import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { COLLECTIONS, getProducts } from "@/lib/catalog";
import { ProductListing } from "@/components/ProductListing";

export const revalidate = 300;

export function generateStaticParams() {
  return COLLECTIONS.map((c) => ({ handle: c.handle }));
}

export async function generateMetadata({ params }: PageProps<"/collections/[handle]">): Promise<Metadata> {
  const { handle } = await params;
  return { title: COLLECTIONS.find((c) => c.handle === handle)?.title ?? "Shop" };
}

export default async function CollectionPage({ params, searchParams }: PageProps<"/collections/[handle]">) {
  const { handle } = await params;
  const collection = COLLECTIONS.find((c) => c.handle === handle);
  if (!collection) notFound();
  const products = (await getProducts()).filter(collection.match);
  return (
    <div className="wrap py-8">
      <h1 className="text-4xl font-extrabold md:text-5xl">{collection.title}</h1>
      <p className="mb-6 mt-2 text-muted">{collection.blurb}</p>
      <ProductListing base={products} params={await searchParams} path={`/collections/${handle}`} defaultSort={collection.defaultSort} />
    </div>
  );
}
