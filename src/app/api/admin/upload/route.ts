import { NextResponse } from "next/server";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { getAdminSession } from "@/lib/auth";

const MAX_BYTES = 5 * 1024 * 1024;

/** Detects the real image type from the file's first bytes (not the client's claim). */
function sniffImage(bytes: Uint8Array): { ext: string; mime: string } | null {
  const hex = Buffer.from(bytes.subarray(0, 12)).toString("hex");
  if (hex.startsWith("ffd8ff")) return { ext: "jpg", mime: "image/jpeg" };
  if (hex.startsWith("89504e470d0a1a0a")) return { ext: "png", mime: "image/png" };
  if (hex.startsWith("52494646") && hex.slice(16, 24) === "57454250") return { ext: "webp", mime: "image/webp" };
  if (hex.slice(8, 16) === "66747970" && /^(61766966|61766973)$/.test(hex.slice(16, 24))) {
    return { ext: "avif", mime: "image/avif" };
  }
  return null;
}

/**
 * Stores product photos. With BLOB_READ_WRITE_TOKEN set (Vercel Blob) the
 * file goes to cloud storage; otherwise it is written to /public/uploads,
 * which only works on a server with a persistent disk.
 */
export async function POST(request: Request) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Ikke autorisert" }, { status: 401 });

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Ingen fil mottatt" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Maks 5 MB per bilde" }, { status: 413 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return NextResponse.json({ error: "Kun JPG, PNG, WebP eller AVIF" }, { status: 415 });

  const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${type.ext}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`produkter/${name}`, Buffer.from(bytes), { access: "public", contentType: type.mime });
    return NextResponse.json({ url: blob.url });
  }

  if (process.env.VERCEL) {
    return NextResponse.json(
      { error: "Bildelagring er ikke konfigurert. Koble til Vercel Blob (BLOB_READ_WRITE_TOKEN)." },
      { status: 503 },
    );
  }
  const dir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), bytes);
  return NextResponse.json({ url: `/uploads/${name}` });
}
