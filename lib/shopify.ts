import "server-only";
import type { Product } from "./types";

/**
 * Shopify Storefront API (read products, create carts → Shopify checkout).
 *
 * Card details are stored on each Shopify product as metafields in the `custom` namespace
 * (create these once in Settings > Custom data > Products — see README):
 *   game, set_name, card_number, rarity, condition (NM/LP/MP/HP), language (EN/JP),
 *   grader, grade, cert_number, sealed_kind, market_price (decimal, GBP), tcg_api_id
 * Product type must be one of: Single, Graded, Sealed.
 * Images: upload the front scan first, back scan second.
 */

const domain = process.env.SHOPIFY_STORE_DOMAIN;
const token = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
const API_VERSION = "2025-07";

export const shopifyEnabled = Boolean(domain && token);

async function storefront<T>(query: string, variables: Record<string, unknown> = {}, revalidate = 300): Promise<T> {
  const res = await fetch(`https://${domain}/api/${API_VERSION}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": token! },
    body: JSON.stringify({ query, variables }),
    next: revalidate ? { revalidate, tags: ["products"] } : undefined,
    cache: revalidate ? undefined : "no-store",
  });
  const json = await res.json();
  if (json.errors) throw new Error("Shopify: " + JSON.stringify(json.errors));
  return json.data as T;
}

const FIELDS = ["game", "set_name", "card_number", "rarity", "condition", "language", "grader", "grade", "cert_number", "sealed_kind", "market_price"];

const PRODUCTS_QUERY = /* GraphQL */ `
  query Products($cursor: String) {
    products(first: 250, after: $cursor, sortKey: CREATED_AT, reverse: true) {
      pageInfo { hasNextPage endCursor }
      nodes {
        id handle title productType createdAt
        images(first: 6) { nodes { url altText } }
        variants(first: 1) { nodes { id quantityAvailable price { amount } } }
        metafields(identifiers: [${FIELDS.map((k) => `{namespace: "custom", key: "${k}"}`).join(", ")}]) { key value }
      }
    }
  }
`;

type ShopifyNode = {
  id: string;
  handle: string;
  title: string;
  productType: string;
  createdAt: string;
  images: { nodes: { url: string; altText: string | null }[] };
  variants: { nodes: { id: string; quantityAvailable: number | null; price: { amount: string } }[] };
  metafields: ({ key: string; value: string } | null)[];
};

function toProduct(n: ShopifyNode, i: number): Product {
  const m = Object.fromEntries(n.metafields.filter(Boolean).map((f) => [f!.key, f!.value]));
  const v = n.variants.nodes[0];
  const type = (n.productType || "Single").toLowerCase() as Product["type"];
  return {
    id: n.id,
    variantId: v?.id ?? "",
    handle: n.handle,
    title: n.title,
    type: ["single", "graded", "sealed"].includes(type) ? type : "single",
    game: m.game ?? "Pokémon",
    set: m.set_name ?? "",
    number: m.card_number,
    rarity: m.rarity,
    condition: m.condition as Product["condition"],
    language: (m.language as Product["language"]) ?? "EN",
    grader: m.grader,
    grade: m.grade,
    cert: m.cert_number,
    sealedKind: m.sealed_kind,
    price: Number(v?.price.amount ?? 0),
    marketPrice: m.market_price ? Number(m.market_price) : undefined,
    stock: v?.quantityAvailable ?? 1,
    images: n.images.nodes.map((img) => ({ url: img.url, alt: img.altText ?? n.title })),
    createdAt: n.createdAt,
    popularity: -i,
  };
}

export async function shopifyProducts(): Promise<Product[]> {
  const out: Product[] = [];
  let cursor: string | null = null;
  do {
    const data: { products: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: ShopifyNode[] } } =
      await storefront(PRODUCTS_QUERY, { cursor });
    out.push(...data.products.nodes.map((n, i) => toProduct(n, out.length + i)));
    cursor = data.products.pageInfo.hasNextPage ? data.products.pageInfo.endCursor : null;
  } while (cursor);
  return out.filter((p) => p.stock > 0);
}

export async function shopifyCheckoutUrl(lines: { variantId: string; quantity: number }[]): Promise<string> {
  const data = await storefront<{ cartCreate: { cart: { checkoutUrl: string } | null; userErrors: { message: string }[] } }>(
    `mutation Cart($lines: [CartLineInput!]!) {
      cartCreate(input: { lines: $lines, buyerIdentity: { countryCode: GB } }) {
        cart { checkoutUrl }
        userErrors { message }
      }
    }`,
    { lines: lines.map((l) => ({ merchandiseId: l.variantId, quantity: l.quantity })) },
    0,
  );
  if (!data.cartCreate.cart) throw new Error(data.cartCreate.userErrors.map((e) => e.message).join(", "));
  return data.cartCreate.cart.checkoutUrl;
}
