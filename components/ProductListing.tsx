import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { SORTS, sortProducts, type Sort } from "@/lib/catalog";
import { CONDITION_NAMES, type Product } from "@/lib/types";
import { ProductCard } from "./ProductCard";

const PAGE_SIZE = 24;
type Params = Record<string, string | string[] | undefined>;
const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);

/** Filters run as a plain GET form, so every filtered page has a shareable URL and works without JavaScript. */
export function ProductListing({ base, params, path, defaultSort = "featured" }: { base: Product[]; params: Params; path: string; defaultSort?: Sort }) {
  const f = {
    set: many(params.set), condition: many(params.condition), rarity: many(params.rarity),
    lang: many(params.lang), grader: many(params.grader), type: many(params.type),
    min: String(params.min ?? ""), max: String(params.max ?? ""),
  };
  const sort = (SORTS.find((s) => s.value === params.sort)?.value ?? defaultSort) as Sort;
  const page = Math.max(1, Number(params.page) || 1);

  const pass = (p: Product, skip?: string) =>
    (skip === "set" || !f.set.length || f.set.includes(p.set)) &&
    (skip === "condition" || !f.condition.length || f.condition.includes(p.condition ?? "")) &&
    (skip === "rarity" || !f.rarity.length || f.rarity.includes(p.rarity ?? "")) &&
    (skip === "lang" || !f.lang.length || f.lang.includes(p.language)) &&
    (skip === "grader" || !f.grader.length || f.grader.includes(p.grader ?? "")) &&
    (skip === "type" || !f.type.length || f.type.includes(p.type)) &&
    (!f.min || p.price >= Number(f.min)) && (!f.max || p.price <= Number(f.max));

  const filtered = sortProducts(base.filter((p) => pass(p)), sort);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const shown = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const facet = (key: keyof typeof f, get: (p: Product) => string | undefined, label: (v: string) => string = (v) => v) => {
    const counts = new Map<string, number>();
    base.filter((p) => pass(p, key)).forEach((p) => { const v = get(p); if (v) counts.set(v, (counts.get(v) ?? 0) + 1); });
    if (counts.size < 2 && !(f[key] as string[]).length) return null;
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([v, n]) => (
      <label key={v} className="flex cursor-pointer items-center gap-2 py-1 text-sm">
        <input type="checkbox" name={key} value={v} defaultChecked={(f[key] as string[]).includes(v)} className="accent-[var(--primary)]" />
        <span className="truncate">{label(v)}</span>
        <span className="ml-auto text-xs text-muted">{n}</span>
      </label>
    ));
  };
  const groups: [string, React.ReactNode][] = [
    ["Type", facet("type", (p) => p.type, (v) => ({ single: "Singles", graded: "Graded", sealed: "Sealed" })[v] ?? v)],
    ["Set", facet("set", (p) => p.set)],
    ["Condition", facet("condition", (p) => p.condition, (v) => CONDITION_NAMES[v as keyof typeof CONDITION_NAMES] ?? v)],
    ["Grading company", facet("grader", (p) => p.grader)],
    ["Rarity", facet("rarity", (p) => p.rarity)],
    ["Language", facet("lang", (p) => p.language, (v) => ({ EN: "English", JP: "Japanese" })[v] ?? v)],
  ];
  const hasFilters = Object.values(f).some((v) => (Array.isArray(v) ? v.length : v));
  const pageHref = (n: number) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => many(v).forEach((x) => k !== "page" && sp.append(k, x)));
    sp.set("page", String(n));
    return `${path}?${sp}`;
  };

  return (
    <div className="grid items-start gap-6 md:grid-cols-[250px_1fr]">
      <form className="rounded-2xl border border-line bg-surface p-4 md:sticky md:top-32">
        {params.q && <input type="hidden" name="q" value={String(params.q)} />}
        <input type="hidden" name="sort" value={sort} />
        <details open className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between font-display text-lg font-bold">
            <span className="flex items-center gap-2"><SlidersHorizontal size={18} /> Filter</span>
            <span className="text-sm font-normal text-muted">{filtered.length} results</span>
          </summary>
          <div className="mt-2 max-h-[60vh] overflow-y-auto pr-1 md:max-h-none">
            {groups.filter(([, g]) => g).map(([t, g]) => (
              <fieldset key={t} className="border-t border-line py-3">
                <legend className="mb-1 text-xs font-bold uppercase tracking-wider text-muted">{t}</legend>
                {g}
              </fieldset>
            ))}
            <fieldset className="border-t border-line py-3">
              <legend className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">Price (£)</legend>
              <div className="flex gap-2">
                <input name="min" type="number" min={0} placeholder="Min" defaultValue={f.min} className="w-full min-w-0 rounded-lg border border-line bg-sunk px-2 py-1.5" />
                <input name="max" type="number" min={0} placeholder="Max" defaultValue={f.max} className="w-full min-w-0 rounded-lg border border-line bg-sunk px-2 py-1.5" />
              </div>
            </fieldset>
            <div className="flex gap-2 border-t border-line pt-3">
              <button className="btn flex-1 py-2 text-sm">Show results</button>
              {hasFilters && <Link href={params.q ? `${path}?q=${encodeURIComponent(String(params.q))}` : path} className="pill text-sm">Clear</Link>}
            </div>
          </div>
        </details>
      </form>

      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">Showing {shown.length} of {filtered.length}</p>
          <div className="flex flex-wrap gap-1.5">
            {SORTS.map((s) => {
              const sp = new URLSearchParams();
              Object.entries(params).forEach(([k, v]) => many(v).forEach((x) => k !== "sort" && k !== "page" && sp.append(k, x)));
              sp.set("sort", s.value);
              return <Link key={s.value} href={`${path}?${sp}`} className="pill px-3 py-1.5 text-xs" data-on={sort === s.value}>{s.label}</Link>;
            })}
          </div>
        </div>
        {shown.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-4">{shown.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        ) : (
          <div className="rounded-2xl border border-line bg-surface p-8 text-center">Nothing matches those filters. <Link href={path} className="font-bold text-primary">Clear filters</Link></div>
        )}
        {pages > 1 && (
          <nav className="mt-8 flex flex-wrap justify-center gap-2">
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <Link key={n} href={pageHref(n)} className="pill min-w-10 justify-center" data-on={n === page}>{n}</Link>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
