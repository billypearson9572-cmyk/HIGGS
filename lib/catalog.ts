import "server-only";
import { demoProducts } from "./demo-products";
import { shopifyEnabled, shopifyProducts } from "./shopify";
import type { Product } from "./types";

export async function getProducts(): Promise<Product[]> {
  return shopifyEnabled ? shopifyProducts() : demoProducts;
}

export async function getProduct(handle: string) {
  return (await getProducts()).find((p) => p.handle === handle);
}

export type Collection = { handle: string; title: string; blurb: string; match: (p: Product) => boolean; defaultSort?: Sort };

export const COLLECTIONS: Collection[] = [
  { handle: "all", title: "Shop everything", blurb: "Every single, slab and sealed product in stock.", match: () => true },
  { handle: "pokemon-singles", title: "Pokémon singles", blurb: "English and Japanese Pokémon singles, condition-checked by hand.", match: (p) => p.game === "Pokémon" && p.type === "single" },
  { handle: "one-piece-singles", title: "One Piece singles", blurb: "One Piece Card Game singles, from commons to manga rares.", match: (p) => p.game === "One Piece" && p.type === "single" },
  { handle: "japanese", title: "Japanese cards", blurb: "Japanese-language singles and sealed.", match: (p) => p.language === "JP" },
  { handle: "graded", title: "Graded slabs", blurb: "PSA, CGC, BGS and ACE slabs. Cert numbers listed on every slab.", match: (p) => p.type === "graded" },
  { handle: "sealed", title: "Sealed product", blurb: "Booster boxes, bundles and Elite Trainer Boxes. Factory sealed.", match: (p) => p.type === "sealed" },
  { handle: "chase", title: "Chase cards", blurb: "The big ones, most valuable first.", match: (p) => p.type !== "sealed" && p.price >= 40, defaultSort: "price-desc" },
  { handle: "new", title: "Just listed", blurb: "Fresh stock, newest first.", match: () => true, defaultSort: "newest" },
];

export type Sort = "featured" | "newest" | "price-asc" | "price-desc" | "value";
export const SORTS: { value: Sort; label: string }[] = [
  { value: "featured", label: "Best selling" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price, low to high" },
  { value: "price-desc", label: "Price, high to low" },
  { value: "value", label: "Best value vs market" },
];

export function sortProducts(list: Product[], sort: Sort) {
  const by: Record<Sort, (a: Product, b: Product) => number> = {
    featured: (a, b) => b.popularity - a.popularity,
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
    value: (a, b) => a.price / (a.marketPrice ?? a.price) - b.price / (b.marketPrice ?? b.price),
  };
  return [...list].sort(by[sort]);
}

export function searchProducts(list: Product[], q: string) {
  const terms = q.toLowerCase().split(/\s+or\s+|,/).map((t) => t.trim()).filter(Boolean);
  if (!terms.length) return list;
  return list.filter((p) => {
    const hay = [p.title, p.set, p.number, p.rarity, p.grader, p.grade, p.sealedKind, p.game].join(" ").toLowerCase();
    return terms.some((t) => t.split(/\s+/).every((w) => hay.includes(w)));
  });
}
