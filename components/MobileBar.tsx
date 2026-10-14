"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutGrid, Repeat, Award, ShoppingBag } from "lucide-react";
import { useCart } from "./CartProvider";

export function MobileBar() {
  const path = usePathname();
  const { count } = useCart();
  const item = (href: string, label: string, Icon: typeof Home, badge?: number) => (
    <Link href={href} className={`relative flex flex-col items-center gap-0.5 py-1 text-[11px] font-bold ${path === href ? "text-primary" : "text-muted"}`}>
      <Icon size={21} />
      {label}
      {badge ? <span className="absolute right-3 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] text-white">{badge}</span> : null}
    </Link>
  );
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 items-end border-t border-line bg-surface px-2 pb-[calc(6px+env(safe-area-inset-bottom))] pt-1.5 md:hidden">
      {item("/", "Home", Home)}
      {item("/collections/all", "Shop", LayoutGrid)}
      <Link href="/sell" className="-mt-7 flex flex-col items-center gap-1 text-[11px] font-extrabold">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-primary text-white shadow-lg ring-4 ring-surface"><Repeat size={22} /></span>
        Sell
      </Link>
      {item("/collections/graded", "Graded", Award)}
      {item("/cart", "Basket", ShoppingBag, count)}
    </nav>
  );
}
