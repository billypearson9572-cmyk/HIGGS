"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingBag, User, Search } from "lucide-react";
import { useCart } from "./CartProvider";
import { Logo } from "./Logo";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/collections/all", label: "Shop" },
  { href: "/collections/pokemon-singles", label: "Pokémon" },
  { href: "/collections/one-piece-singles", label: "One Piece" },
  { href: "/collections/graded", label: "Graded" },
  { href: "/collections/sealed", label: "Sealed" },
  { href: "/sell", label: "Sell to us" },
];

export function Header() {
  const path = usePathname();
  const { count } = useCart();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
      <div className="wrap flex items-center gap-4 py-3">
        <Link href="/" className="min-w-0"><Logo /></Link>
        <form action="/search" className="ml-auto hidden max-w-md flex-1 md:flex">
          <label className="flex w-full items-center gap-2 rounded-full border border-line bg-sunk px-4 py-2">
            <Search size={16} className="text-muted" />
            <input name="q" placeholder="Search a card, set or number…" className="w-full bg-transparent outline-none" />
          </label>
        </form>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <span className="rounded-full p-2.5 text-muted" title="Customer accounts are switched on in Shopify"><User size={22} /></span>
          <Link href="/cart" className="relative rounded-full p-2.5 hover:bg-sunk" aria-label={`Basket, ${count} items`}>
            <ShoppingBag size={22} />
            {count > 0 && <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-white">{count}</span>}
          </Link>
        </div>
      </div>
      <nav className="wrap no-scrollbar flex gap-2 overflow-x-auto pb-3">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="pill" data-on={n.href === "/" ? path === "/" : path.startsWith(n.href)}>
            {n.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
