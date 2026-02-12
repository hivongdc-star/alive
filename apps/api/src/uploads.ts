import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
}

export function safeExtFromMime(mime?: string): string {
  const m = (mime ?? "").toLowerCase();
  if (m.includes("png")) return ".png";
  if (m.includes("jpeg") || m.includes("jpg")) return ".jpg";
  if (m.includes("webp")) return ".webp";
  return ".bin";
}

export function newFileName(prefix: string, ext: string) {
  const rnd = crypto.randomBytes(16).toString("hex");
  return `${prefix}_${Date.now()}_${rnd}${ext}`;
}

export function publicUrl(base: string, fileRel: string): string {
  const b = base.endsWith("/") ? base.slice(0, -1) : base;
  const r = fileRel.startsWith("/") ? fileRel : `/${fileRel}`;
  return `${b}${r}`;
}

export function writeFileAtomic(fullPath: string, buf: Buffer) {
  const dir = path.dirname(fullPath);
  ensureDir(dir);
  const tmp = fullPath + ".tmp";
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, fullPath);
}
