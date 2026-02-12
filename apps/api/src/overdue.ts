import { prisma } from "./prisma.js";

export function startOverdueScheduler(rtEmitToUser: (userId: string, event: string, payload: unknown) => void) {
  const intervalMs = 30_000;

  const tick = async () => {
    const now = new Date();

    const scenarios = await prisma.scenario.findMany({
      where: { enabled: true },
      include: { recipients: true, state: true }
    });

    for (const s of scenarios) {
      const st = s.state;
      if (!st) continue;

      const dueAt = new Date(st.lastCheckinAt.getTime() + s.overdueAfterSeconds * 1000);
      if (now <= dueAt) continue;

      const lastOver = st.lastOverSentAt;
      if (lastOver && s.overdueRepeatSeconds) {
        const nextAt = new Date(lastOver.getTime() + s.overdueRepeatSeconds * 1000);
        if (now < nextAt) continue;
      } else if (lastOver && !s.overdueRepeatSeconds) {
        continue; // send once
      }

      if (s.recipients.length) {
        await prisma.notification.createMany({
          data: s.recipients.map((r) => ({
            recipientUserId: r.recipientUserId,
            type: "over" as const,
            fromUserId: s.ownerUserId,
            scenarioId: s.id,
            text: s.overdueText
          }))
        });

        for (const r of s.recipients) {
          rtEmitToUser(r.recipientUserId, "over", {
            fromUserId: s.ownerUserId,
            scenarioId: s.id,
            text: s.overdueText,
            createdAt: now.toISOString()
          });
        }
      }

      await prisma.scenarioState.update({ where: { scenarioId: s.id }, data: { lastOverSentAt: now } });
    }
  };

  const t0 = setTimeout(() => void tick(), 5000);
  const t = setInterval(() => void tick(), intervalMs);

  return () => {
    clearTimeout(t0);
    clearInterval(t);
  };
}
