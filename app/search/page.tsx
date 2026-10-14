import { getProducts, searchProducts } from "@/lib/catalog";
import { ProductListing } from "@/components/ProductListing";

export const metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const params = await searchParams;
  const q = String(params.q ?? "").trim();
  const results = searchProducts(await getProducts(), q);
  return (
    <div className="wrap py-8">
      <form className="mb-6 flex max-w-2xl gap-2">
        <input name="q" defaultValue={q} placeholder="Search a card, set or number…" className="w-full rounded-full border border-line bg-surface px-5 py-3" aria-label="Search" />
        <button className="btn">Search</button>
      </form>
      <h1 className="mb-6 text-3xl font-extrabold">{q ? <>Results for “{q}”</> : "Search everything"}</h1>
      <ProductListing base={results} params={params} path="/search" />
    </div>
  );
}
