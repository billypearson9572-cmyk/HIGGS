import { revalidateTag } from "next/cache";
import { brand } from "@/lib/brand";

/**
 * Live price sync. Vercel Cron calls this daily (vercel.json). On Vercel Pro, change the schedule to every 4 hours.
 *
 * For each Shopify product with a `custom.tcg_api_id` metafield (e.g. "swsh8-271", the
 * Pokémon TCG API card id), it:
 *   1. fetches the Cardmarket trend price (EUR) from the Pokémon TCG API,
 *   2. converts it to GBP with today's ECB rate,
 *   3. saves it to `custom.market_price`, and sets the selling price to `autoPricePct`% of market.
 * Price moves over MAX_AUTO_CHANGE are skipped and reported instead, so a bad data point
 * can't reprice an expensive card. One Piece, graded and sealed prices: add a JustTCG source here
 * (Phase 4), or set `custom.market_price` by hand.
 */

const MAX_AUTO_CHANGE = 0.3;
const ADMIN_VERSION = "2025-07";

export const maxDuration = 300;

export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "Unauthorised" }, { status: 401 });
  }
  const domain = process.env.SHOPIFY_STORE_DOMAIN;
  const adminToken = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
  if (!domain || !adminToken) return Response.json({ skipped: "Shopify admin token not set" });

  const admin = async <T,>(query: string, variables: Record<string, unknown> = {}): Promise<T> => {
    const res = await fetch(`https://${domain}/admin/api/${ADMIN_VERSION}/graphql.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": adminToken },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
    });
    const json = await res.json();
    if (json.errors) throw new Error(JSON.stringify(json.errors));
    return json.data;
  };

  const fx = await fetch("https://api.frankfurter.app/latest?from=EUR&to=GBP", { cache: "no-store" }).then((r) => r.json());
  const eurToGbp: number = fx.rates.GBP;

  type Node = { id: string; title: string; apiId: { value: string } | null; variants: { nodes: { id: string; price: string }[] } };
  const products: Node[] = [];
  let cursor: string | null = null;
  do {
    const data: { products: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: Node[] } } = await admin(
      `query($cursor: String) { products(first: 250, after: $cursor, query: "status:active") {
        pageInfo { hasNextPage endCursor }
        nodes { id title apiId: metafield(namespace: "custom", key: "tcg_api_id") { value } variants(first: 1) { nodes { id price } } }
      } }`,
      { cursor },
    );
    products.push(...data.products.nodes.filter((n) => n.apiId?.value));
    cursor = data.products.pageInfo.hasNextPage ? data.products.pageInfo.endCursor : null;
  } while (cursor);

  const updated: string[] = [];
  const flagged: string[] = [];
  for (const p of products) {
    const card = await fetch(`https://api.pokemontcg.io/v2/cards/${p.apiId!.value}`, {
      headers: process.env.POKEMONTCG_API_KEY ? { "X-Api-Key": process.env.POKEMONTCG_API_KEY } : {},
      cache: "no-store",
    }).then((r) => (r.ok ? r.json() : null));
    const eur: number | undefined = card?.data?.cardmarket?.prices?.trendPrice ?? card?.data?.cardmarket?.prices?.averageSellPrice;
    if (!eur) continue;

    const market = +(eur * eurToGbp).toFixed(2);
    const variant = p.variants.nodes[0];
    const oldPrice = Number(variant.price);
    const newPrice = Math.max(0.25, +((market * brand.autoPricePct) / 100).toFixed(2));
    if (oldPrice && Math.abs(newPrice - oldPrice) / oldPrice > MAX_AUTO_CHANGE) {
      flagged.push(`${p.title}: ${oldPrice} → ${newPrice} (check by hand)`);
      continue;
    }
    await admin(
      `mutation($productId: ID!, $variants: [ProductVariantsBulkInput!]!, $metafields: [MetafieldsSetInput!]!) {
        productVariantsBulkUpdate(productId: $productId, variants: $variants) { userErrors { message } }
        metafieldsSet(metafields: $metafields) { userErrors { message } }
      }`,
      {
        productId: p.id,
        variants: [{ id: variant.id, price: newPrice.toFixed(2) }],
        metafields: [{ ownerId: p.id, namespace: "custom", key: "market_price", type: "number_decimal", value: market.toFixed(2) }],
      },
    );
    updated.push(p.title);
  }

  revalidateTag("products", "max");
  return Response.json({ checked: products.length, updated: updated.length, flagged, eurToGbp });
}
