"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useTransition } from "react";
import { Lock } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { brand } from "@/lib/brand";
import { gbp } from "@/lib/format";
import { startCheckout } from "../actions";

export default function CartPage() {
  const { lines, setQty } = useCart();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const subtotal = lines.reduce((a, l) => a + l.price * l.quantity, 0);
  const toFree = brand.freeShippingOver - subtotal;

  const checkout = () =>
    start(async () => {
      setError(null);
      const r = await startCheckout(lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })));
      if (r.url) window.location.href = r.url;
      else setError(r.error ?? "Something went wrong.");
    });

  return (
    <div className="wrap py-8">
      <h1 className="mb-6 text-4xl font-extrabold">Your basket</h1>
      {!lines.length ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center">
          <p className="mb-4 text-lg">Your basket is empty.</p>
          <Link href="/collections/all" className="btn">Start shopping</Link>
        </div>
      ) : (
        <div className="grid items-start gap-6 md:grid-cols-[1fr_360px]">
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {lines.map((l) => (
              <li key={l.variantId} className="flex items-center gap-4 p-4">
                <div className="relative aspect-[5/7] w-16 flex-none overflow-hidden rounded-md bg-sunk">
                  {l.image && <Image src={l.image} alt="" fill sizes="64px" className="object-contain" />}
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={`/products/${l.handle}`} className="line-clamp-2 font-bold hover:underline">{l.title}</Link>
                  <p className="text-sm text-muted">{gbp(l.price)} each</p>
                </div>
                <input type="number" min={0} max={l.max} value={l.quantity} onChange={(e) => setQty(l.variantId, +e.target.value)}
                  className="w-16 rounded-lg border border-line bg-sunk px-2 py-1.5" aria-label="Quantity" />
                <span className="w-20 text-right font-bold">{gbp(l.price * l.quantity)}</span>
              </li>
            ))}
          </ul>
          <aside className="space-y-4 rounded-2xl border border-line bg-surface p-5 md:sticky md:top-32">
            <div className="flex justify-between text-lg"><span>Subtotal</span><b>{gbp(subtotal)}</b></div>
            <p className="rounded-xl bg-sunk p-3 text-sm">
              {toFree > 0 ? <>Add <b>{gbp(toFree)}</b> more for free Royal Mail Tracked.</> : <b className="text-good">You&apos;ve got free Royal Mail Tracked delivery.</b>}
            </p>
            <p className="text-sm text-muted">Delivery options (Large Letter, Tracked 48, Tracked 24, Special Delivery) and any discount codes are chosen at checkout.</p>
            <button onClick={checkout} disabled={pending} className="btn w-full py-3.5 text-base"><Lock size={16} /> {pending ? "Opening checkout…" : "Checkout securely"}</button>
            {error && <p className="rounded-xl border border-bad/40 bg-bad/5 p-3 text-sm text-bad">{error}</p>}
            <p className="text-center text-xs text-muted">Visa · Mastercard · Amex · Apple Pay · Google Pay · PayPal · Shop Pay</p>
          </aside>
        </div>
      )}
    </div>
  );
}
