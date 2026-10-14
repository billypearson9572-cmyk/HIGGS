import { brand } from "@/lib/brand";
import { shopifyEnabled } from "@/lib/shopify";

export const metadata = { title: "Brand checklist", robots: { index: false } };

const ITEMS: [string, unknown, string][] = [
  ["Brand name", brand.name, "lib/brand.ts → name"],
  ["Logo (square SVG or PNG)", brand.logo, "Put it in /public and set lib/brand.ts → logo"],
  ["Homepage headline", brand.tagline, "lib/brand.ts → tagline"],
  ["About us (footer)", brand.aboutShort, "lib/brand.ts → aboutShort"],
  ["Town you post from", brand.postedFrom, "lib/brand.ts → postedFrom"],
  ["Contact email", brand.email, "lib/brand.ts → email"],
  ["Instagram", brand.instagram, "lib/brand.ts → instagram"],
  ["TikTok", brand.tiktok, "lib/brand.ts → tiktok"],
  ["Company name (legal requirement)", brand.companyName, "lib/brand.ts → companyName"],
  ["Company number (if Ltd)", brand.companyNumber, "lib/brand.ts → companyNumber"],
  ["Business address (legal requirement)", brand.address, "lib/brand.ts → address"],
  ["Dispatch cut-off time", brand.dispatchCutoff, "lib/brand.ts → dispatchCutoff"],
  ["Review score", brand.reviews, "lib/brand.ts → reviews"],
  ["Brand colours", true, "lib/brand.ts → colors (currently stand-in green and yellow)"],
  ["Shopify connected", shopifyEnabled, "Vercel env vars, see README"],
];

export default function BrandPage() {
  const done = ITEMS.filter(([, v]) => v).length;
  return (
    <div className="wrap max-w-3xl py-10">
      <h1 className="text-4xl font-extrabold">Brand checklist</h1>
      <p className="mt-2 text-muted">{done} of {ITEMS.length} done. Anything not filled in shows on the site with a <span className="placeholder px-1">dashed orange outline</span>.</p>
      <ul className="mt-6 divide-y divide-line rounded-2xl border border-line bg-surface">
        {ITEMS.map(([label, value, where]) => (
          <li key={label} className="flex items-start gap-3 p-4">
            <span className={`mt-0.5 grid h-6 w-6 flex-none place-items-center rounded-full text-xs font-bold ${value ? "bg-good text-white" : "border-2 border-line"}`}>{value ? "✓" : ""}</span>
            <div><p className="font-bold">{label}</p><p className="text-sm text-muted">{where}</p></div>
          </li>
        ))}
      </ul>
      <h2 id="policies" className="mt-12 text-2xl font-extrabold">Policy pages</h2>
      <p className="mt-2 text-muted">
        Written in Shopify (Settings → Policies): refund policy (14-day cooling-off for UK consumers), privacy policy, terms of service and shipping policy.
        Shopify shows them at checkout automatically, and we&apos;ll link them in the footer.
      </p>
    </div>
  );
}
