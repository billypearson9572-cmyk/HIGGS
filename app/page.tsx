import Link from "next/link";
import { Search, Truck, ScanLine, ShieldCheck, Package, TrendingUp } from "lucide-react";
import { brand } from "@/lib/brand";
import { getProducts, sortProducts } from "@/lib/catalog";
import { gbp } from "@/lib/format";
import { CardPhoto } from "@/components/CardPhoto";
import { ProductCard } from "@/components/ProductCard";

export const revalidate = 300;

export default async function Home() {
  const products = await getProducts();
  const newest = sortProducts(products, "newest");
  const binder = newest.filter((p) => p.type !== "sealed").slice(0, 9);
  const count = (f: (p: (typeof products)[number]) => boolean) => products.filter(f).reduce((a, p) => a + p.stock, 0);

  return (
    <>
      {/* HERO */}
      <section className="hero-pattern pb-24 pt-10 text-white md:pb-28 md:pt-14">
        <div className="wrap grid items-center gap-10 md:grid-cols-[1.05fr_1fr]">
          <div>
            <p className="mb-3 text-sm font-bold uppercase tracking-widest text-highlight">UK card shop · Pokémon &amp; One Piece</p>
            <h1 className="text-5xl font-extrabold leading-[0.95] md:text-7xl">
              {brand.tagline ?? (
                <span className="placeholder">Your headline <span className="text-highlight">goes here.</span></span>
              )}
            </h1>
            <p className="mt-5 max-w-xl text-lg text-white/85">{brand.heroIntro}</p>
            <form action="/search" className="mt-6 flex max-w-xl items-center gap-2 rounded-full bg-white p-1.5 pl-5 text-ink shadow-xl">
              <input name="q" placeholder="Search a card, set or number…" className="w-full bg-transparent outline-none" aria-label="Search" />
              <button className="grid h-11 w-11 flex-none place-items-center rounded-full bg-primary text-white" aria-label="Search"><Search size={18} /></button>
            </form>
            <p className="mt-4 flex items-center gap-2 text-sm font-bold"><Truck size={18} /> Free Royal Mail Tracked on orders over {gbp(brand.freeShippingOver)}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {[["Pokémon singles", "/collections/pokemon-singles"], ["One Piece singles", "/collections/one-piece-singles"], ["Graded slabs", "/collections/graded"], ["Sealed", "/collections/sealed"], ["Chase cards", "/collections/chase"]].map(([l, h]) => (
                <Link key={h} href={h} className="rounded-full bg-white/15 px-4 py-2 text-sm font-bold hover:bg-white/25">{l}</Link>
              ))}
            </div>
            <div className="mt-8 flex gap-10">
              <Stat n={count((p) => p.game === "Pokémon")} label="Pokémon in stock" />
              <Stat n={count((p) => p.game === "One Piece")} label="One Piece in stock" />
              <Stat n={count((p) => p.type === "graded")} label="Graded slabs" />
            </div>
          </div>

          {/* binder page of the newest stock */}
          <div className="rounded-3xl bg-white/10 p-3 shadow-2xl ring-1 ring-white/20 backdrop-blur md:p-4">
            <div className="mb-3 flex items-center justify-between px-1 text-xs font-bold uppercase tracking-widest text-white/80">
              <span>Fresh in the binder</span><Link href="/collections/new" className="hover:underline">See all →</Link>
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-white p-2.5 md:gap-3 md:p-3">
              {binder.map((p) => (
                <Link key={p.id} href={`/products/${p.handle}`} className="group relative block rounded-lg bg-sunk p-1 transition hover:-translate-y-1">
                  <CardPhoto product={p} sizes="140px" />
                  <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-ink px-2 py-0.5 text-[11px] font-extrabold text-white shadow">{gbp(p.price)}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* TRUST STRIP */}
      <div className="wrap -mt-14 md:-mt-16">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-xl md:grid-cols-4">
          <Trust icon={<TrendingUp size={20} />} title="Priced live" text="Checked against UK market prices every few hours" />
          <Trust icon={<ScanLine size={20} />} title="Real photos" text="See photos of the exact copy you're buying" />
          <Trust icon={<ShieldCheck size={20} />} title="Secure checkout" text="Card, Apple Pay, Google Pay, PayPal, Shop Pay" />
          <Trust icon={<Package size={20} />} title={brand.postedFrom ? `Posted from ${brand.postedFrom}` : "Royal Mail Tracked"} text="Sleeved, toploaded and sent in a rigid mailer" />
        </div>
      </div>

      <Rail title="Just listed" sub="The newest additions to the shop." href="/collections/new" products={newest.slice(0, 10)} />

      <section className="wrap mt-16">
        <SectionHead title="Popular cards" sub="Big hits and fan favourites." href="/collections/chase" link="See all chase cards" />
        <div className="mb-5 flex flex-wrap gap-2">
          {["Charizard", "Umbreon", "Gengar", "Pikachu", "Luffy", "PSA 10", "Booster Box"].map((t) => (
            <Link key={t} href={`/search?q=${encodeURIComponent(t)}`} className="pill border-ink">{t}</Link>
          ))}
        </div>
        <Grid products={sortProducts(products.filter((p) => p.type !== "sealed"), "price-desc").slice(0, 5)} />
      </section>

      <Rail title="Graded slabs" sub="PSA, CGC, BGS and ACE. Cert number on every listing." href="/collections/graded" products={products.filter((p) => p.type === "graded").slice(0, 5)} />
      <Rail title="Sealed product" sub="Booster boxes, bundles and ETBs." href="/collections/sealed" products={products.filter((p) => p.type === "sealed").slice(0, 5)} />

      {/* HOW ORDERS ARE HANDLED */}
      <section className="wrap mt-16">
        <SectionHead title="What you can count on" />
        <div className="grid gap-4 md:grid-cols-3">
          <How icon={<ScanLine />} title="Photos of your actual card" text="Each listing shows its own front and back photos, so you know exactly what turns up." />
          <How icon={<ShieldCheck />} title="Honest condition grades" text="Near Mint, Lightly Played, Moderately Played or Heavily Played, judged carefully and conservatively." />
          <How icon={<Package />} title="Safe, quick dispatch" text={`Penny sleeve, toploader, team bag and rigid mailer. Orders before ${brand.dispatchCutoff ?? "[cut-off time]"} go out the same day.`} />
        </div>
      </section>

      {/* SELL BAND */}
      <section className="wrap mt-16">
        <div className="flex flex-col items-start justify-between gap-5 rounded-3xl border-2 border-ink bg-highlight p-8 shadow-[6px_6px_0_var(--ink)] md:flex-row md:items-center md:p-10">
          <div>
            <h2 className="text-3xl font-extrabold md:text-4xl">Turn your spare cards into cash</h2>
            <p className="mt-2 max-w-xl text-ink/80">Get an instant quote on your cards based on today&apos;s market price. Cash by bank transfer, or more in store credit.</p>
          </div>
          <Link href="/sell" className="rounded-full bg-ink px-6 py-3 font-extrabold text-white">Get a quote</Link>
        </div>
      </section>
    </>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return <div><div className="font-display text-3xl font-extrabold">{n.toLocaleString("en-GB")}</div><div className="text-sm text-white/75">{label}</div></div>;
}
function Trust({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="bg-surface p-4 md:p-5">
      <div className="mb-1 flex items-center gap-2 font-display text-lg font-extrabold text-primary">{icon}{title}</div>
      <p className="text-xs text-muted md:text-sm">{text}</p>
    </div>
  );
}
function How({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="flex gap-4 rounded-2xl border border-line bg-surface p-5">
      <div className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-primary/10 text-primary">{icon}</div>
      <div><h3 className="text-lg font-bold">{title}</h3><p className="mt-1 text-sm text-muted">{text}</p></div>
    </div>
  );
}
function SectionHead({ title, sub, href, link = "See everything" }: { title: string; sub?: string; href?: string; link?: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="text-3xl font-extrabold md:text-4xl">{title}</h2>{sub && <p className="mt-1 text-muted">{sub}</p>}</div>
      {href && <Link href={href} className="font-bold text-primary hover:underline">{link} →</Link>}
    </div>
  );
}
function Grid({ products }: { products: Parameters<typeof ProductCard>[0]["product"][] }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-5">{products.map((p) => <ProductCard key={p.id} product={p} />)}</div>;
}
function Rail(props: { title: string; sub: string; href: string; products: Parameters<typeof Grid>[0]["products"] }) {
  if (!props.products.length) return null;
  return (
    <section className="wrap mt-16">
      <SectionHead title={props.title} sub={props.sub} href={props.href} />
      <Grid products={props.products} />
    </section>
  );
}
