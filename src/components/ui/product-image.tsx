import Image, { type ImageProps } from "next/image";

// Hosts optimised by next/image (see images.remotePatterns in next.config.ts).
const OPTIMIZED_REMOTE = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//;

/**
 * next/image wrapper. Local SVG visuals are served as-is, and photos on an
 * unknown https host are loaded directly instead of crashing the page.
 */
export function ProductImage(props: ImageProps) {
  const src = typeof props.src === "string" ? props.src : "";
  const passthrough =
    src.endsWith(".svg") ||
    src.startsWith("/bilder/") || // photos stored in Workers KV (card-free Cloudflare preview)
    (src.startsWith("http") && !OPTIMIZED_REMOTE.test(src));
  return <Image {...props} unoptimized={props.unoptimized ?? passthrough} alt={props.alt} />;
}
