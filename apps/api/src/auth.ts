import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "./prisma.js";

const SignupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  displayName: z.string().min(1).max(50)
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128)
});

export async function registerAuthRoutes(app: FastifyInstance) {
  app.post("/auth/signup-email", async (req, reply) => {
    const body = SignupSchema.parse(req.body);
    const email = body.email.toLowerCase();

    const existing = await prisma.authIdentity.findUnique({
      where: { provider_providerSubject: { provider: "email", providerSubject: email } }
    });
    if (existing) return reply.code(409).send({ error: "EMAIL_EXISTS" });

    const passwordHash = await bcrypt.hash(body.password, 10);

    const user = await prisma.user.create({
      data: {
        displayName: body.displayName,
        identities: {
          create: { provider: "email", providerSubject: email, passwordHash }
        }
      }
    });

    const code = formatUserCode(user.codeNumber);
    await prisma.user.update({ where: { id: user.id }, data: { code } });

    const token = app.jwt.sign({ sub: user.id });
    return reply.send({ token, user: { id: user.id, code, displayName: user.displayName } });
  });

  app.post("/auth/login-email", async (req, reply) => {
    const body = LoginSchema.parse(req.body);
    const email = body.email.toLowerCase();

    const identity = await prisma.authIdentity.findUnique({
      where: { provider_providerSubject: { provider: "email", providerSubject: email } },
      include: { user: true }
    });
    if (!identity?.passwordHash) return reply.code(401).send({ error: "INVALID_CREDENTIALS" });

    const ok = await bcrypt.compare(body.password, identity.passwordHash);
    if (!ok) return reply.code(401).send({ error: "INVALID_CREDENTIALS" });

    let code = identity.user.code;
    if (!code) {
      code = formatUserCode(identity.user.codeNumber);
      await prisma.user.update({ where: { id: identity.user.id }, data: { code } });
    }

    const token = app.jwt.sign({ sub: identity.user.id });
    return reply.send({ token, user: { id: identity.user.id, code, displayName: identity.user.displayName } });
  });

  app.get("/auth/oauth/status", async (_req, reply) => {
    return reply.send({
      googleEnabled: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      facebookEnabled: Boolean(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET)
    });
  });
}

export function formatUserCode(n: number): string {
  return "A" + String(n).padStart(4, "0");
}
