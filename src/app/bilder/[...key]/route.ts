/**
 * Serves product photos uploaded in the card-free Cloudflare preview, where
 * they are stored in the Workers KV namespace PRODUCT_IMAGES_KV instead of R2.
 * Anywhere else (Node.js, Vercel, R2 setups) this route answers 404.
 */
type KVStore = {
  getWithMetadata(key: string, type: "arrayBuffer"): Promise<{ value: ArrayBuffer | null; metadata: { contentType?: string } | null }>;
};

const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  if (!onWorkers) return new Response("Not found", { status: 404 });
  const { key } = await params;
  const path = key.join("/");
  if (!/^produkter\/[0-9]+-[0-9a-f]{12}\.(jpg|png|webp|avif)$/.test(path)) return new Response("Not found", { status: 404 });

  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const kv = (getCloudflareContext().env as unknown as { PRODUCT_IMAGES_KV?: KVStore }).PRODUCT_IMAGES_KV;
  if (!kv) return new Response("Not found", { status: 404 });

  const { value, metadata } = await kv.getWithMetadata(path, "arrayBuffer");
  const contentType = metadata?.contentType ?? "";
  if (!value || !ALLOWED.has(contentType)) return new Response("Not found", { status: 404 });
  return new Response(value, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
