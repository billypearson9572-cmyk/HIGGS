"use client";

import { createContext, useContext, useEffect, useState } from "react";

export type CartLine = { variantId: string; handle: string; title: string; price: number; image?: string; quantity: number; max: number; type: string };

type Ctx = {
  lines: CartLine[];
  count: number;
  add: (line: Omit<CartLine, "quantity">, qty?: number) => void;
  setQty: (variantId: string, qty: number) => void;
  clear: () => void;
  toast: string | null;
};

const CartContext = createContext<Ctx | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- load saved basket after hydration
      setLines(JSON.parse(localStorage.getItem("cart") ?? "[]"));
    } catch {}
  }, []);
  useEffect(() => {
    try { localStorage.setItem("cart", JSON.stringify(lines)); } catch {}
  }, [lines]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const add: Ctx["add"] = (line, qty = 1) => {
    const existing = lines.find((l) => l.variantId === line.variantId);
    const next = Math.min(line.max, (existing?.quantity ?? 0) + qty);
    if (existing && existing.quantity === next) { setToast("That's all we have in stock"); return; }
    setLines(existing ? lines.map((l) => (l.variantId === line.variantId ? { ...l, quantity: next } : l)) : [...lines, { ...line, quantity: next }]);
    setToast(`Added to basket: ${line.title}`);
  };
  const setQty = (variantId: string, qty: number) =>
    setLines((ls) => ls.flatMap((l) => (l.variantId !== variantId ? [l] : qty <= 0 ? [] : [{ ...l, quantity: Math.min(l.max, qty) }])));

  return (
    <CartContext.Provider value={{ lines, count: lines.reduce((a, l) => a + l.quantity, 0), add, setQty, clear: () => setLines([]), toast }}>
      {children}
      {toast && (
        <div role="status" className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white shadow-xl md:bottom-8">
          {toast}
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart outside CartProvider");
  return c;
}
