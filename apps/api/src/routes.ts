import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "./prisma.js";
import path from "node:path";
import { ensureDir, newFileName, publicUrl, safeExtFromMime, writeFileAtomic } from "./uploads.js";
import { createRateLimiter } from "./rateLimit.js";

const MaxMsg = 120;

const OverrideTextSchema = z.object({ overrideText: z.string().min(1).max(MaxMsg).optional() });

const PatchMeSchema = z.object({
  displayName: z.string().min(1).max(50).optional(),
  locale: z.string().max(20).optional()
});

const LookupSchema = z.object({
  code: z.string().regex(/^A\d{4,}$/)
});

const InviteSchema = z.object({
  code: z.string().regex(/^A\d{4,}$/)
});

const ScenarioSchema = z.object({
  title: z.string().min(1).max(60),
  checkinText: z.string().min(1).max(MaxMsg),
  overdueText: z.string().min(1).max(MaxMsg),
  overdueAfterSeconds: z.number().int().positive().max(60 * 60 * 24 * 30),
  overdueRepeatSeconds: z.number().int().positive().max(60 * 60 * 24 * 30).nullable().optional(),
  checkinCooldownSeconds: z.number().int().nonnegative().max(60 * 60 * 24),
  enabled: z.boolean().optional(),
  recipientIds: z.array(z.string().uuid()).optional()
});

function getUserId(req: any): string {
  return String(req.user?.sub ?? "");
}

const lookupLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 10 }); // 10 / 10min / IP
const inviteLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 5 });  // 5 / 10min / user

export async function registerRoutes(app: FastifyInstance) {
  app.get("/me", { preHandler: app.auth }, async (req) => {
    const userId = getUserId(req);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return { error: "NOT_FOUND" };
    return {
      id: user.id,
      code: user.code,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      avatarBlurUrl: user.avatarBlurUrl,
      locale: user.locale
    };
  });

  app.patch("/me", { preHandler: app.auth }, async (req, reply) => {
    const userId = getUserId(req);
    const body = PatchMeSchema.parse(req.body);
    const updated = await prisma.user.update({ where: { id: userId }, data: body });
    return reply.send({ ok: true, user: { id: updated.id, code: updated.code, displayName: updated.displayName, avatarUrl: updated.avatarUrl, avatarBlurUrl: updated.avatarBlurUrl } });
  });
// Upload avatar (multipart: field "file")
app.post("/me/avatar", { preHandler: app.auth }, async (req, reply) => {
  const userId = getUserId(req);
  const file = await (req as any).file({ limits: { fileSize: 2 * 1024 * 1024 } });
  if (!file) return reply.code(400).send({ error: "NO_FILE" });

  const mime = String(file.mimetype ?? "");
  const ext = safeExtFromMime(mime);
  if (![".png", ".jpg", ".webp"].includes(ext)) return reply.code(400).send({ error: "UNSUPPORTED_TYPE" });

  const buf = await file.toBuffer();
  const uploadsDir = path.resolve(process.env.UPLOAD_DIR ?? "./uploads");
  ensureDir(uploadsDir);

  const fname = newFileName("avatar", ext);
  const full = path.join(uploadsDir, fname);
  writeFileAtomic(full, buf);

  const base = process.env.PUBLIC_BASE_URL ?? "http://localhost:4010";
  const url = publicUrl(base, `/uploads/${fname}`);

  const user = await prisma.user.update({
    where: { id: userId },
    data: { avatarUrl: url, avatarBlurUrl: url }
  });

  return reply.send({ ok: true, avatarUrl: user.avatarUrl, avatarBlurUrl: user.avatarBlurUrl });
});


  // Lookup by code for invite confirm (name + blurred avatar only) + anti-enumeration
  app.get("/users/lookup", async (req, reply) => {
    const ip = (req.headers["x-forwarded-for"] as string) ?? req.ip;
    const rl = lookupLimiter.isAllowed(ip);
    if (!rl.ok) return reply.code(429).send({ error: "RATE_LIMIT", retryAfterMs: rl.retryAfterMs });

    const q = LookupSchema.parse(req.query);
    const user = await prisma.user.findUnique({ where: { code: q.code } });
    if (!user) return reply.code(404).send({ error: "NOT_FOUND" });
    return reply.send({ code: user.code, displayName: user.displayName, avatarUrl: user.avatarUrl, avatarBlurUrl: user.avatarBlurUrl });
  });

  // Contacts
  app.get("/contacts", { preHandler: app.auth }, async (req) => {
    const userId = getUserId(req);

    const items = await prisma.contact.findMany({
      where: { userId },
      include: { target: true }
    });

    const incoming = await prisma.contact.findMany({
      where: { contactUserId: userId, status: "pending" },
      include: { owner: true }
    });

    return {
      contacts: items.map((c) => ({
        id: c.id,
        status: c.status,
        user: {
          id: c.target.id,
          code: c.target.code,
          displayName: c.target.displayName,
          avatarUrl: c.target.avatarUrl,
          avatarBlurUrl: c.target.avatarBlurUrl
        }
      })),
      incomingInvites: incoming.map((c) => ({
        id: c.id,
        fromUser: {
          id: c.owner.id,
          code: c.owner.code,
          displayName: c.owner.displayName,
          avatarUrl: c.owner.avatarUrl,
          avatarBlurUrl: c.owner.avatarBlurUrl
        }
      }))
    };
  });

  app.post("/contacts/invite", { preHandler: app.auth }, async (req, reply) => {
    const userId = getUserId(req);

    const rl = inviteLimiter.isAllowed(userId);
    if (!rl.ok) return reply.code(429).send({ error: "RATE_LIMIT", retryAfterMs: rl.retryAfterMs });

    const body = InviteSchema.parse(req.body);
    const target = await prisma.user.findUnique({ where: { code: body.code } });
    if (!target) return reply.code(404).send({ error: "NOT_FOUND" });
    if (target.id === userId) return reply.code(400).send({ error: "CANNOT_INVITE_SELF" });

    const existing = await prisma.contact.findUnique({ where: { userId_contactUserId: { userId, contactUserId: target.id } } });
    if (existing) return reply.code(409).send({ error: "ALREADY_EXISTS" });

    const contact = await prisma.contact.create({ data: { userId, contactUserId: target.id, status: "pending" } });

    await prisma.notification.create({ data: { recipientUserId: target.id, type: "invite", fromUserId: userId, text: "Invite" } });
    app.rtEmitToUser(target.id, "invite", { fromUserId: userId });

    return reply.send({ ok: true, id: contact.id });
  });

  app.post("/contacts/:id/accept", { preHandler: app.auth }, async (req, reply) => {
    const userId = getUserId(req);
    const id = z.string().uuid().parse((req.params as any).id);

    const invite = await prisma.contact.findUnique({ where: { id } });
    if (!invite || invite.contactUserId !== userId) return reply.code(404).send({ error: "NOT_FOUND" });

    const updated = await prisma.contact.update({ where: { id }, data: { status: "accepted" } });

    await prisma.contact.upsert({
      where: { userId_contactUserId: { userId, contactUserId: updated.userId } },
      update: { status: "accepted" },
      create: { userId, contactUserId: updated.userId, status: "accepted" }
    });

    return reply.send({ ok: true });
  });

  app.post("/contacts/:id/reject", { preHandler: app.auth }, async (req, reply) => {
    const userId = getUserId(req);
    const id = z.string().uuid().parse((req.params as any).id);

    const invite = await prisma.contact.findUnique({ where: { id } });
    if (!invite || invite.contactUserId !== userId) return reply.code(404).send({ error: "NOT_FOUND" });

    await prisma.contact.delete({ where: { id } });
    return reply.send({ ok: true });
  });

  // Scenarios
  app.get("/scenarios", { preHandler: app.auth }, async (req) => {
    const userId = getUserId(req);
    const items = await prisma.scenario.findMany({
      where: { ownerUserId: userId },
      include: { recipients: true, state: true },
      orderBy: { updatedAt: "desc" }
    });

    return items.map((s) => ({
      id: s.id,
      title: s.title,
      checkinText: s.checkinText,
      overdueText: s.overdueText,
      overdueAfterSeconds: s.overdueAfterSeconds,
      overdueRepeatSeconds: s.overdueRepeatSeconds,
      checkinCooldownSeconds: s.checkinCooldownSeconds,
      enabled: s.enabled,
      recipientIds: s.recipients.map((r) => r.recipientUserId),
      lastCheckinAt: s.state?.lastCheckinAt ?? null
    }));
  });

  async function assertRecipientsAreAccepted(ownerUserId: string, recipientIds: string[]) {
    if (!recipientIds.length) return;
    const accepted = await prisma.contact.findMany({
      where: { userId: ownerUserId, status: "accepted", contactUserId: { in: recipientIds } }
    });
    if (accepted.length !== recipientIds.length) {
      throw new Error("RECIPIENT_NOT_ACCEPTED");
    }
  }

  app.post("/scenarios", { preHandler: app.auth }, async (req, reply) => {
    const userId = getUserId(req);
    const body = ScenarioSchema.parse(req.body);

    if (body.recipientIds) {
  try {
    await assertRecipientsAreAccepted(userId, body.recipientIds);
  } catch {
    return reply.code(400).send({ error: "RECIPIENT_NOT_ACCEPTED" });
  }
}


    const scenario = await prisma.scenario.create({
      data: {
        ownerUserId: userId,
        title: body.title,
        checkinText: body.checkinText,
        overdueText: body.overdueText,
        overdueAfterSeconds: body.overdueAfterSeconds,
        overdueRepeatSeconds: body.overdueRepeatSeconds ?? null,
        checkinCooldownSeconds: body.checkinCooldownSeconds,
        enabled: body.enabled ?? true,
        recipients: body.recipientIds
          ? { createMany: { data: body.recipientIds.map((id) => ({ recipientUserId: id })) } }
          : undefined,
        state: { create: {} }
      }
    });

    return reply.send({ ok: true, id: scenario.id });
  });

  app.patch("/scenarios/:id", { preHandler: app.auth }, async (req, reply) => {
    const userId = getUserId(req);
    const id = z.string().uuid().parse((req.params as any).id);
    const body = ScenarioSchema.partial().parse(req.body);

    const found = await prisma.scenario.findUnique({ where: { id } });
    if (!found || found.ownerUserId !== userId) return reply.code(404).send({ error: "NOT_FOUND" });

    if (body.recipientIds) {
  try {
    await assertRecipientsAreAccepted(userId, body.recipientIds);
  } catch {
    return reply.code(400).send({ error: "RECIPIENT_NOT_ACCEPTED" });
  }
}


    if (body.recipientIds) {
      await prisma.scenarioRecipient.deleteMany({ where: { scenarioId: id } });
      if (body.recipientIds.length) {
        await prisma.scenarioRecipient.createMany({
          data: body.recipientIds.map((rid) => ({ scenarioId: id, recipientUserId: rid }))
        });
      }
    }

    await prisma.scenario.update({
      where: { id },
      data: {
        title: body.title,
        checkinText: body.checkinText,
        overdueText: body.overdueText,
        overdueAfterSeconds: body.overdueAfterSeconds,
        overdueRepeatSeconds: body.overdueRepeatSeconds === undefined ? undefined : body.overdueRepeatSeconds,
        checkinCooldownSeconds: body.checkinCooldownSeconds,
        enabled: body.enabled
      }
    });

    return reply.send({ ok: true });
  });

  // Check-in all enabled scenarios (optional overrideText <= 120)
app.post("/checkins", { preHandler: app.auth }, async (req, reply) => {
  const userId = getUserId(req);
  const body = OverrideTextSchema.safeParse(req.body ?? {});
  const overrideText = body.success ? body.data.overrideText : undefined;

  const scenarios = await prisma.scenario.findMany({
    where: { ownerUserId: userId, enabled: true },
    include: { recipients: true, state: true }
  });

  const now = new Date();
  const results: Array<{ scenarioId: string; sent: boolean; reason?: string }> = [];

  for (const s of scenarios) {
    const last = s.state?.lastCheckinAt ?? new Date(0);
    const diff = now.getTime() - last.getTime();
    const cooldownMs = s.checkinCooldownSeconds * 1000;

    if (cooldownMs > 0 && diff < cooldownMs) {
      await prisma.checkin.create({ data: { ownerUserId: userId, scenarioId: s.id, spamBlocked: true } });
      results.push({ scenarioId: s.id, sent: false, reason: "COOLDOWN" });
      continue;
    }

    await prisma.checkin.create({ data: { ownerUserId: userId, scenarioId: s.id, spamBlocked: false } });

    await prisma.scenarioState.upsert({
      where: { scenarioId: s.id },
      update: { lastCheckinAt: now, lastOverSentAt: null },
      create: { scenarioId: s.id, lastCheckinAt: now }
    });

    const textToSend = overrideText ?? s.checkinText;

    if (s.recipients.length) {
      await prisma.notification.createMany({
        data: s.recipients.map((r) => ({
          recipientUserId: r.recipientUserId,
          type: "checkin" as const,
          fromUserId: userId,
          scenarioId: s.id,
          text: textToSend
        }))
      });

      for (const r of s.recipients) {
        app.rtEmitToUser(r.recipientUserId, "checkin", {
          fromUserId: userId,
          scenarioId: s.id,
          text: textToSend,
          createdAt: now.toISOString()
        });
      }
    }

    results.push({ scenarioId: s.id, sent: true });
  }

  return reply.send({ ok: true, results });
});

  // Send single scenario now (optional overrideText <= 120)
app.post("/scenarios/:id/send", { preHandler: app.auth }, async (req, reply) => {
  const userId = getUserId(req);
  const id = z.string().uuid().parse((req.params as any).id);
  const body = OverrideTextSchema.safeParse(req.body ?? {});
  const overrideText = body.success ? body.data.overrideText : undefined;

  const s = await prisma.scenario.findUnique({ where: { id }, include: { recipients: true, state: true } });
  if (!s || s.ownerUserId !== userId) return reply.code(404).send({ error: "NOT_FOUND" });
  if (!s.enabled) return reply.code(400).send({ error: "DISABLED" });

  const now = new Date();
  const last = s.state?.lastCheckinAt ?? new Date(0);
  const diff = now.getTime() - last.getTime();
  const cooldownMs = s.checkinCooldownSeconds * 1000;

  if (cooldownMs > 0 && diff < cooldownMs) {
    await prisma.checkin.create({ data: { ownerUserId: userId, scenarioId: s.id, spamBlocked: true } });
    return reply.code(429).send({ error: "COOLDOWN" });
  }

  await prisma.checkin.create({ data: { ownerUserId: userId, scenarioId: s.id, spamBlocked: false } });

  await prisma.scenarioState.upsert({
    where: { scenarioId: s.id },
    update: { lastCheckinAt: now, lastOverSentAt: null },
    create: { scenarioId: s.id, lastCheckinAt: now }
  });

  const textToSend = overrideText ?? s.checkinText;

  if (s.recipients.length) {
    await prisma.notification.createMany({
      data: s.recipients.map((r) => ({
        recipientUserId: r.recipientUserId,
        type: "checkin" as const,
        fromUserId: userId,
        scenarioId: s.id,
        text: textToSend
      }))
    });

    for (const r of s.recipients) {
      app.rtEmitToUser(r.recipientUserId, "checkin", {
        fromUserId: userId,
        scenarioId: s.id,
        text: textToSend,
        createdAt: now.toISOString()
      });
    }
  }

  return reply.send({ ok: true });
});

  // Notifications inbox
  app.get("/notifications", { preHandler: app.auth }, async (req) => {
    const userId = getUserId(req);
    return prisma.notification.findMany({
      where: { recipientUserId: userId },
      orderBy: { createdAt: "desc" },
      take: 200
    });
  });

  app.post("/notifications/:id/read", { preHandler: app.auth }, async (req, reply) => {
    const userId = getUserId(req);
    const id = z.string().uuid().parse((req.params as any).id);
    const n = await prisma.notification.findUnique({ where: { id } });
    if (!n || n.recipientUserId !== userId) return reply.code(404).send({ error: "NOT_FOUND" });
    await prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
    return reply.send({ ok: true });
  });
}
