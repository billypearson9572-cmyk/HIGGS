import type { Product } from "./types";

/**
 * Sample stock, used only until Shopify is connected (see README).
 * These have no photos on purpose: photos come from the owner's own front/back
 * scans uploaded to each Shopify product, and the site shows a photo slot until then.
 */
type Row = [Product["type"], string, string, string, string, string, string, "EN" | "JP", number, number?, Partial<Product>?];

const rows: Row[] = [
  ["single", "Pokémon", "Gengar VMAX (Alternate Art)", "Fusion Strike", "271/264", "Secret Rare", "NM", "EN", 310],
  ["single", "Pokémon", "Umbreon VMAX (Alternate Art)", "Evolving Skies", "215/203", "Secret Rare", "NM", "EN", 520],
  ["single", "Pokémon", "Rayquaza VMAX (Alternate Art)", "Evolving Skies", "218/203", "Secret Rare", "LP", "EN", 290],
  ["single", "Pokémon", "Lugia V (Alternate Art)", "Silver Tempest", "186/195", "Secret Rare", "NM", "EN", 165],
  ["single", "Pokémon", "Charizard ex", "151", "199/165", "Special Illustration Rare", "NM", "EN", 105],
  ["single", "Pokémon", "Blastoise ex", "151", "200/165", "Special Illustration Rare", "NM", "EN", 48],
  ["single", "Pokémon", "Mew ex", "151", "205/165", "Hyper Rare", "NM", "EN", 18],
  ["single", "Pokémon", "Pikachu", "151 (SV2a)", "173/165", "Art Rare", "NM", "JP", 32],
  ["single", "Pokémon", "Charizard ex", "Obsidian Flames", "125/197", "Double Rare", "NM", "EN", 6.5],
  ["single", "Pokémon", "Sylveon ex", "Prismatic Evolutions", "156/131", "Special Illustration Rare", "NM", "EN", 95],
  ["single", "Pokémon", "Charizard", "Base Set", "4/102", "Holo Rare", "MP", "EN", 240],
  ["single", "Pokémon", "Blastoise", "Base Set", "2/102", "Holo Rare", "LP", "EN", 120],
  ["single", "Pokémon", "Mewtwo", "Base Set", "10/102", "Holo Rare", "MP", "EN", 28],
  ["single", "Pokémon", "Pikachu", "Base Set", "58/102", "Common", "LP", "EN", 4.2],
  ["single", "Pokémon", "Charizard EX", "Generations", "12/83", "EX Rare", "NM", "EN", 22],
  ["single", "Pokémon", "Eevee", "Prismatic Evolutions", "074/131", "Common", "NM", "EN", 0.6],
  ["single", "One Piece", "Monkey.D.Luffy", "Awakening of the New Era", "OP05-119", "Secret Rare", "NM", "EN", 120],
  ["single", "One Piece", "Shanks", "Romance Dawn", "OP01-120", "Secret Rare", "LP", "EN", 45],
  ["single", "One Piece", "Roronoa Zoro", "Romance Dawn", "OP01-025", "Super Rare", "NM", "EN", 3.5],
  ["single", "One Piece", "Nami", "Romance Dawn", "OP01-016", "Rare", "NM", "JP", 1.8],
  ["graded", "Pokémon", "Charizard", "Base Set", "4/102", "Holo Rare", "", "EN", 2100, 0, { grader: "PSA", grade: "9" }],
  ["graded", "Pokémon", "Umbreon VMAX (Alternate Art)", "Evolving Skies", "215/203", "Secret Rare", "", "EN", 1350, 0, { grader: "PSA", grade: "10" }],
  ["graded", "Pokémon", "Pikachu", "Base Set", "58/102", "Common", "", "EN", 95, 0, { grader: "CGC", grade: "9.5" }],
  ["graded", "One Piece", "Monkey.D.Luffy", "Awakening of the New Era", "OP05-119", "Secret Rare", "", "EN", 420, 0, { grader: "PSA", grade: "10" }],
  ["graded", "Pokémon", "Mewtwo", "Base Set", "10/102", "Holo Rare", "", "EN", 180, 0, { grader: "ACE", grade: "9" }],
  ["sealed", "Pokémon", "Prismatic Evolutions Elite Trainer Box", "Prismatic Evolutions", "", "", "", "EN", 85, 0, { sealedKind: "Elite Trainer Box" }],
  ["sealed", "Pokémon", "151 Booster Bundle", "151", "", "", "", "EN", 42, 0, { sealedKind: "Booster Bundle (6 packs)" }],
  ["sealed", "Pokémon", "Evolving Skies Booster Box", "Evolving Skies", "", "", "", "EN", 1050, 0, { sealedKind: "Booster Box (36 packs)" }],
  ["sealed", "Pokémon", "Terastal Festival ex Booster Box", "Terastal Festival", "", "", "", "JP", 95, 0, { sealedKind: "Booster Box (10 packs)" }],
  ["sealed", "One Piece", "OP-09 Emperors in the New World Booster Box", "OP-09", "", "", "", "EN", 110, 0, { sealedKind: "Booster Box (24 packs)" }],
];

const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export const demoProducts: Product[] = rows.map(([type, game, name, set, number, rarity, cond, language, market, , extra], i) => {
  const gradeBit = extra?.grader ? ` ${extra.grader} ${extra.grade}` : "";
  const condBit = type === "single" ? ` ${cond}` : "";
  const title = type === "sealed" ? name : `${name} ${number}${gradeBit}`;
  const price = Math.round(market * 0.95 * 100) / 100;
  return {
    id: `demo-${i + 1}`,
    variantId: `demo-variant-${i + 1}`,
    handle: slug(`${name} ${set} ${number}${gradeBit}${condBit} ${language}`),
    title,
    type,
    game,
    set,
    number: number || undefined,
    rarity: rarity || undefined,
    condition: type === "single" ? (cond as Product["condition"]) : undefined,
    language,
    price: price < 1 ? Math.max(0.25, price) : price,
    marketPrice: market,
    stock: type === "sealed" ? 3 + (i % 4) : i % 3 === 0 ? 2 : 1,
    images: [],
    createdAt: new Date(Date.UTC(2026, 9, 14) - ((i * 7) % 30) * 86_400_000).toISOString(),
    popularity: (i * 37) % 100,
    ...extra,
  };
});
