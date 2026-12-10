import { NextResponse } from "next/server";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { getAdminSession } from "@/lib/auth";

const ALLOWED = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" } as const;
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Stores uploaded product photos in /public/uploads. This works on a
 * VPS / Node server. On serverless hosting (e.g. Vercel) the file system
 * is read-only: swap this for object storage (S3, Cloudinary, Vercel Blob).
 */
export async function POST(request: Request) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Ikke autorisert" }, { status: 401 });

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Ingen fil mottatt" }, { status: 400 });
  const ext = ALLOWED[file.type as keyof typeof ALLOWED];
  if (!ext) return NextResponse.json({ error: "Kun JPG, PNG, WebP eller AVIF" }, { status: 415 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Maks 5 MB per bilde" }, { status: 413 });

  const dir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
  await fs.writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ url: `/uploads/${name}` });
}
