export type ProductType = "single" | "graded" | "sealed";
export type Condition = "NM" | "LP" | "MP" | "HP";

export type Product = {
  id: string;
  variantId: string;
  handle: string;
  title: string;
  type: ProductType;
  game: string; // "Pokémon" | "One Piece"
  set: string;
  number?: string;
  rarity?: string;
  condition?: Condition;
  language: "EN" | "JP";
  grader?: string;
  grade?: string;
  cert?: string;
  sealedKind?: string;
  price: number; // GBP
  marketPrice?: number; // GBP, kept up to date by the price sync
  stock: number;
  images: { url: string; alt: string }[]; // [front, back, ...] — your own photos
  createdAt: string;
  popularity: number;
};

export const CONDITION_NAMES: Record<Condition, string> = {
  NM: "Near Mint",
  LP: "Lightly Played",
  MP: "Moderately Played",
  HP: "Heavily Played",
};
