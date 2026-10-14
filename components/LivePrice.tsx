"use client";

import { useEffect, useRef, useState } from "react";
import { gbp, pctUnderMarket } from "@/lib/format";

/** Re-checks the price every 60s while the page is open, and flashes when it changes. */
export function LivePrice({ handle, price: initialPrice, market: initialMarket }: { handle: string; price: number; market?: number }) {
  const [state, setState] = useState({ price: initialPrice, market: initialMarket, dir: "" as "" | "up" | "down", checked: new Date() });
  const prev = useRef(initialPrice);

  useEffect(() => {
    const tick = async () => {
      try {
        const res = await fetch(`/api/prices?handle=${encodeURIComponent(handle)}`, { cache: "no-store" });
        if (!res.ok) return;
        const d: { price: number; market?: number } = await res.json();
        const dir = d.price > prev.current ? "up" : d.price < prev.current ? "down" : "";
        prev.current = d.price;
        setState({ price: d.price, market: d.market, dir, checked: new Date() });
      } catch {}
    };
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [handle]);

  const off = pctUnderMarket(state.price, state.market);
  return (
    <div className="space-y-2">
      <div key={state.price} className={`inline-block font-display text-4xl font-extrabold ${state.dir === "up" ? "flash-up" : state.dir === "down" ? "flash-down" : ""}`}>
        {gbp(state.price)}
      </div>
      {state.market && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span>Market price <b>{gbp(state.market)}</b></span>
          {off > 0 && <span className="font-bold text-good">{off}% under market</span>}
          <span className="inline-flex items-center gap-1.5 text-xs text-muted">
            <span className="h-2 w-2 animate-pulse rounded-full bg-good" /> Live · checked {state.checked.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
      )}
    </div>
  );
}
