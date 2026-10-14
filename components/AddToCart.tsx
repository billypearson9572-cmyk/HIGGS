"use client";

import { useState } from "react";
import type { Product } from "@/lib/types";
import { useCart } from "./CartProvider";

const lineFor = (p: Product) => ({ variantId: p.variantId, handle: p.handle, title: p.title, price: p.price, image: p.images[0]?.url, max: p.stock, type: p.type });

export function AddButton({ product }: { product: Product }) {
  const { add } = useCart();
  return (
    <button
      onClick={(e) => { e.preventDefault(); add(lineFor(product)); }}
      className="rounded-full bg-primary px-4 py-1.5 text-sm font-extrabold text-white hover:bg-primary-dark"
    >
      Add
    </button>
  );
}

export function AddToCartBox({ product }: { product: Product }) {
  const { add } = useCart();
  const [qty, setQty] = useState(1);
  return (
    <div className="flex flex-wrap items-center gap-3">
      {product.stock > 1 && (
        <label className="flex items-center gap-2 text-sm font-semibold">
          Qty
          <input type="number" min={1} max={product.stock} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(product.stock, +e.target.value || 1)))}
            className="w-16 rounded-lg border border-line bg-sunk px-2 py-2" />
        </label>
      )}
      <button onClick={() => add(lineFor(product), qty)} className="btn flex-1 py-3.5 text-base">Add to basket</button>
    </div>
  );
}
