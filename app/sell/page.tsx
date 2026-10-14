import { getProducts } from "@/lib/catalog";
import { brand } from "@/lib/brand";
import { SellQuote } from "@/components/SellQuote";

export const metadata = { title: "Sell to us" };
export const revalidate = 300;

export default async function SellPage() {
  const cards = (await getProducts())
    .filter((p) => p.type !== "sealed" && p.marketPrice)
    .map((p) => ({ id: p.id, label: `${p.title} · ${p.set}`, market: p.marketPrice!, graded: p.type === "graded" }));
  return (
    <div className="wrap py-8">
      <p className="text-sm font-bold uppercase tracking-wider text-primary">Sell to us</p>
      <h1 className="mt-1 text-4xl font-extrabold md:text-5xl">Get an instant offer on your cards</h1>
      <p className="mb-8 mt-3 max-w-2xl text-muted">
        Search for each card, choose its condition, and see our offer straight away. We pay {brand.buylist.cashPct}% of market price in cash, or{" "}
        {brand.buylist.creditPct}% as store credit. Bulk lots and whole collections are welcome too.
      </p>
      <SellQuote cards={cards} cashPct={brand.buylist.cashPct} creditPct={brand.buylist.creditPct} />
    </div>
  );
}
