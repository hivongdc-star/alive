import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import { createServer } from "node:http";
import path from "node:path";
import { Server as SocketIOServer } from "socket.io";
import { loadEnv } from "./env.js";
import { prisma } from "./prisma.js";
import { registerAuthRoutes } from "./auth.js";
import { registerRoutes } from "./routes.js";
import { startOverdueScheduler } from "./overdue.js";

declare module "fastify" {
  interface FastifyInstance {
    auth: any;
    rtEmitToUser: (userId: string, event: string, payload: unknown) => void;
  }
}

const env = loadEnv();

const app = Fastify({ logger: true });

await app.register(cors, { origin: true });
await app.register(jwt, { secret: env.JWT_SECRET });
await app.register(multipart);

  await app.register(fastifyStatic, {
    root: path.resolve(env.UPLOAD_DIR),
    prefix: "/uploads/",
    decorateReply: false
  });

app.decorate("auth", async (req: any, reply: any) => {
  try {
    req.user = await req.jwtVerify();
  } catch {
    return reply.code(401).send({ error: "UNAUTHORIZED" });
  }
});

const httpServer = createServer(app.server);

const io = new SocketIOServer(httpServer, { cors: { origin: true } });

// token in handshake.auth.token
io.use(async (socket, next) => {
  try {
    const token = (socket.handshake.auth as any)?.token;
    if (!token) return next(new Error("NO_TOKEN"));
    const payload = app.jwt.verify(token) as any;
    socket.data.userId = String(payload.sub);
    next();
  } catch {
    next(new Error("BAD_TOKEN"));
  }
});

io.on("connection", (socket) => {
  const userId = socket.data.userId as string;
  socket.join(`user:${userId}`);
});

app.decorate("rtEmitToUser", (userId: string, event: string, payload: unknown) => {
  io.to(`user:${userId}`).emit(event, payload);
});

app.get("/health", async () => ({ ok: true }));

await registerAuthRoutes(app);
await registerRoutes(app);

// Safety: repair missing codes (idempotent)
app.get("/admin/repair-codes", async () => {
  const users = await prisma.user.findMany({ where: { code: null } });
  for (const u of users) {
    const code = "A" + String(u.codeNumber).padStart(4, "0");
    await prisma.user.update({ where: { id: u.id }, data: { code } });
  }
  return { repaired: users.length };
});

const stopScheduler = startOverdueScheduler(app.rtEmitToUser);

httpServer.listen({ port: env.PORT, host: "0.0.0.0" }, () => {
  app.log.info(`API listening on http://localhost:${env.PORT}`);
});

async function shutdown() {
  stopScheduler();
  await prisma.$disconnect();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
