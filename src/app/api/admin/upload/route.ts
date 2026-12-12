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

/** Cloudflare R2 bucket bound as PRODUCT_IMAGES in wrangler.jsonc (Workers only). */
type R2Bucket = { put(key: string, value: Uint8Array, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown> };
/** Workers KV namespace bound as PRODUCT_IMAGES_KV (card-free preview, cloudflare/free-preview). */
type KVStore = { put(key: string, value: Uint8Array, options?: { metadata?: { contentType: string } }): Promise<unknown> };
const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

/**
 * Stores product photos. With BLOB_READ_WRITE_TOKEN set (Vercel Blob) the
 * file goes to cloud storage; on Cloudflare Workers it goes to the R2 bucket
 * PRODUCT_IMAGES (public URL in R2_PUBLIC_URL), or, in the card-free preview,
 * to the KV namespace PRODUCT_IMAGES_KV (served by /bilder/...); otherwise it is written to
 * /public/uploads, which only works on a server with a persistent disk.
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

  if (onWorkers) {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const cfEnv = getCloudflareContext().env as unknown as { PRODUCT_IMAGES?: R2Bucket; PRODUCT_IMAGES_KV?: KVStore };
    const bucket = cfEnv.PRODUCT_IMAGES;
    const publicUrl = process.env.R2_PUBLIC_URL?.replace(/\/+$/, "");
    if (!bucket && cfEnv.PRODUCT_IMAGES_KV) {
      const key = `produkter/${name}`;
      await cfEnv.PRODUCT_IMAGES_KV.put(key, bytes, { metadata: { contentType: type.mime } });
      return NextResponse.json({ url: `/bilder/${key}` });
    }
    if (!bucket || !publicUrl) {
      return NextResponse.json(
        { error: "Bildelagring er ikke konfigurert. Koble til R2-bøtta PRODUCT_IMAGES og sett R2_PUBLIC_URL." },
        { status: 503 },
      );
    }
    const key = `produkter/${name}`;
    await bucket.put(key, bytes, { httpMetadata: { contentType: type.mime } });
    return NextResponse.json({ url: `${publicUrl}/${key}` });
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
