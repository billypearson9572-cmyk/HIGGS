import Link from "next/link";
import type { Product } from "@/lib/types";
import { CONDITION_NAMES } from "@/lib/types";
import { gbp, pctUnderMarket } from "@/lib/format";
import { CardPhoto } from "./CardPhoto";
import { AddButton } from "./AddToCart";

export function ProductCard({ product: p }: { product: Product }) {
  const off = pctUnderMarket(p.price, p.marketPrice);
  return (
    <Link href={`/products/${p.handle}`} className="group flex min-w-0 flex-col gap-2 rounded-2xl border border-line bg-surface p-3 transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative rounded-xl bg-sunk p-2">
        <CardPhoto product={p} />
        {off >= 3 && <span className="absolute left-1 top-1 rounded-full bg-highlight px-2 py-0.5 text-[11px] font-extrabold text-ink">{off}% under market</span>}
        {p.language === "JP" && <span className="absolute right-1 top-1 rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-white">JP</span>}
      </div>
      <div className="truncate text-xs text-muted">{p.set}</div>
      <div className="line-clamp-2 min-h-[2.5em] text-sm font-extrabold uppercase leading-tight">{p.title}</div>
      <div className="flex flex-wrap gap-1">
        {p.type === "single" && p.condition && <Chip tone="good">{CONDITION_NAMES[p.condition]}</Chip>}
        {p.type === "graded" && <Chip tone="gold">{p.grader} {p.grade}</Chip>}
        {p.type === "sealed" && <Chip tone="good">Factory sealed</Chip>}
        {p.rarity && <Chip>{p.rarity}</Chip>}
        {p.stock === 1 && <Chip>Last one</Chip>}
      </div>
      <div className="mt-auto flex items-end justify-between gap-2 pt-1">
        <div className="min-w-0">
          <div className="font-display text-lg font-extrabold leading-none">{gbp(p.price)}</div>
          {p.marketPrice && <div className="mt-1 truncate text-[11px] text-muted">Market {gbp(p.marketPrice)}</div>}
        </div>
        <AddButton product={p} />
      </div>
    </Link>
  );
}

export function Chip({ children, tone }: { children: React.ReactNode; tone?: "good" | "gold" }) {
  const cls = tone === "good" ? "bg-good/10 text-good" : tone === "gold" ? "bg-highlight/40 text-ink" : "bg-sunk text-muted";
  return <span className={`truncate rounded-md px-1.5 py-0.5 text-[11px] font-bold ${cls}`}>{children}</span>;
}
