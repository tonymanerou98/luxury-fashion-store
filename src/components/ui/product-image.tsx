import Image, { type ImageProps } from "next/image";

/** next/image wrapper: local SVG visuals are served as-is, photos are optimised. */
export function ProductImage(props: ImageProps) {
  const src = typeof props.src === "string" ? props.src : "";
  return <Image {...props} unoptimized={props.unoptimized ?? src.endsWith(".svg")} alt={props.alt} />;
}
