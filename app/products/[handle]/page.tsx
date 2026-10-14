import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Truck, ShieldCheck, Package } from "lucide-react";
import { brand } from "@/lib/brand";
import { getProduct, getProducts } from "@/lib/catalog";
import { gbp } from "@/lib/format";
import { CONDITION_NAMES } from "@/lib/types";
import { Gallery } from "@/components/Gallery";
import { LivePrice } from "@/components/LivePrice";
import { AddToCartBox } from "@/components/AddToCart";
import { ProductCard } from "@/components/ProductCard";

export const revalidate = 300;

export async function generateMetadata({ params }: PageProps<"/products/[handle]">): Promise<Metadata> {
  const p = await getProduct((await params).handle);
  return p ? { title: p.title, description: `${p.title} from ${p.set}. ${gbp(p.price)}, posted by Royal Mail.` } : {};
}

export default async function ProductPage({ params }: PageProps<"/products/[handle]">) {
  const { handle } = await params;
  const p = await getProduct(handle);
  if (!p) notFound();

  const specs: [string, string | undefined][] =
    p.type === "sealed"
      ? [["Product", p.sealedKind], ["Set", p.set], ["Game", p.game], ["Language", p.language === "JP" ? "Japanese" : "English"], ["Condition", "Factory sealed"]]
      : [
          ["Set", p.set], ["Number", p.number], ["Rarity", p.rarity], ["Game", p.game], ["Language", p.language === "JP" ? "Japanese" : "English"],
          ...(p.type === "graded"
            ? ([["Grading company", p.grader], ["Grade", p.grade], ["Cert number", p.cert ?? "Shown in photos"]] as [string, string | undefined][])
            : ([["Condition", p.condition && CONDITION_NAMES[p.condition]]] as [string, string | undefined][])),
        ];
  const related = (await getProducts()).filter((x) => x.id !== p.id && (x.set === p.set || x.game === p.game)).slice(0, 5);
  const collection = p.type === "graded" ? ["Graded slabs", "/collections/graded"] : p.type === "sealed" ? ["Sealed", "/collections/sealed"] : p.game === "One Piece" ? ["One Piece singles", "/collections/one-piece-singles"] : ["Pokémon singles", "/collections/pokemon-singles"];

  return (
    <div className="wrap py-6">
      <nav className="mb-5 text-sm text-muted">
        <Link href="/" className="hover:underline">Home</Link> / <Link href={collection[1]} className="hover:underline">{collection[0]}</Link> / <span>{p.set}</span>
      </nav>
      <div className="grid items-start gap-8 md:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:gap-14">
        <Gallery product={p} />
        <div className="space-y-6">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-primary">{p.game} · {p.set}</p>
            <h1 className="mt-1 text-3xl font-extrabold md:text-4xl">{p.title}</h1>
          </div>
          <div className="space-y-4 rounded-2xl border border-line bg-surface p-5">
            <LivePrice handle={p.handle} price={p.price} market={p.marketPrice} />
            <p className={`text-sm font-bold ${p.stock === 1 ? "text-bad" : "text-good"}`}>{p.stock === 1 ? "Last one in stock" : `${p.stock} in stock`}</p>
            <AddToCartBox product={p} />
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-2xl border border-line bg-surface p-5 text-sm">
            {specs.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>
            ))}
          </dl>
          <ul className="space-y-3 text-sm">
            <li className="flex gap-3"><Truck size={20} className="flex-none text-primary" />
              <span><b>Free Royal Mail Tracked</b> over {gbp(brand.freeShippingOver)}. {p.price >= 250 ? "Sent Special Delivery (insured) because of its value." : "Tracked 24 and Special Delivery available at checkout."}</span></li>
            <li className="flex gap-3"><Package size={20} className="flex-none text-primary" />
              <span>{p.type === "single" ? "Penny sleeve, toploader and team bag, in a rigid mailer." : p.type === "graded" ? "Slab in a bubble sleeve, boxed with padding." : "Boxed with padding to protect the corners."}</span></li>
            <li className="flex gap-3"><ShieldCheck size={20} className="flex-none text-primary" />
              <span>Secure checkout. 14-day returns on unopened orders.</span></li>
          </ul>
        </div>
      </div>
      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-5 text-3xl font-extrabold">You might also like</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-5">{related.map((r) => <ProductCard key={r.id} product={r} />)}</div>
        </section>
      )}
    </div>
  );
}
