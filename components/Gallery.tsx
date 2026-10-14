"use client";

import { useState } from "react";
import type { Product } from "@/lib/types";
import { CardPhoto } from "./CardPhoto";

export function Gallery({ product }: { product: Product }) {
  const sides = Math.max(2, product.images.length);
  const [side, setSide] = useState(0);
  return (
    <div className="space-y-3">
      <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
        <div className="mx-auto max-w-[380px]">
          <CardPhoto product={product} side={side} sizes="(max-width: 768px) 90vw, 380px" priority />
        </div>
      </div>
      <div className="flex gap-2">
        {Array.from({ length: sides }, (_, i) => (
          <button key={i} onClick={() => setSide(i)} className="pill" data-on={side === i}>
            {i === 0 ? "Front" : i === 1 ? "Back" : `Photo ${i + 1}`}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">
        {product.images.length
          ? "The exact card you'll receive, photographed front and back."
          : "Photo slot: upload your own front and back photos to this product in Shopify and they appear here."}
      </p>
    </div>
  );
}
