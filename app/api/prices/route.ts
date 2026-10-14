import { getProduct } from "@/lib/catalog";

/** Current price for one product. Polled by <LivePrice> on product pages. */
export async function GET(req: Request) {
  const handle = new URL(req.url).searchParams.get("handle") ?? "";
  const p = await getProduct(handle);
  if (!p) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ price: p.price, market: p.marketPrice, stock: p.stock }, { headers: { "Cache-Control": "s-maxage=30, stale-while-revalidate=60" } });
}
