import { NextResponse } from "next/server";
import { getProducts } from "@/lib/products";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json({ results: [] });
  const products = await getProducts({ query: q.slice(0, 60) });
  return NextResponse.json({
    results: products.slice(0, 6).map((p) => ({
      slug: p.slug,
      name: p.name,
      price: p.price,
      image: p.images[0] ?? "",
      category: p.category,
    })),
  });
}
