import Image from "next/image";
import { Camera } from "lucide-react";
import type { Product } from "@/lib/types";

const GAME_TINT: Record<string, string> = { "Pokémon": "#3d6fd6", "One Piece": "#c8402f" };

/**
 * Shows the product's own photo (from Shopify). Until a photo is uploaded it shows
 * a labelled photo slot in the right shape: card, graded slab, or sealed box.
 */
export function CardPhoto({ product, side = 0, sizes = "(max-width: 640px) 50vw, 240px", priority = false }: {
  product: Product;
  side?: number;
  sizes?: string;
  priority?: boolean;
}) {
  const img = product.images[side];
  if (img) {
    return (
      <div className="relative aspect-[5/7] w-full overflow-hidden rounded-lg bg-sunk">
        <Image src={img.url} alt={img.alt} fill sizes={sizes} priority={priority} className="object-contain" />
      </div>
    );
  }

  const tint = GAME_TINT[product.game] ?? "#5c6a64";
  const label = side === 1 ? "Back photo" : "Front photo";
  const slot = (
    <div className="photo-slot relative h-full w-full overflow-hidden rounded-md" style={{ ["--slot" as string]: tint }}>
      <div className="absolute inset-[7%] rounded border-2 border-white/40" />
      <div className="relative z-10 flex h-full flex-col items-center justify-center gap-1.5 p-3 text-center text-white">
        <Camera size={22} strokeWidth={2.2} className="opacity-90" />
        <span className="text-[11px] font-bold uppercase tracking-wider opacity-90">{label}</span>
        <span className="line-clamp-2 text-xs font-semibold opacity-80">{product.set}{product.number ? ` · ${product.number}` : ""}</span>
      </div>
    </div>
  );

  if (product.type === "graded") {
    const color = { PSA: "#c2372b", CGC: "#1f4fd1", BGS: "#222", ACE: "#b8860b" }[product.grader ?? ""] ?? "#555";
    return (
      <div className="flex aspect-[5/7] w-full flex-col gap-[4%] rounded-lg bg-gradient-to-b from-[#e2e8ee] to-[#bcc6d2] p-[6%]">
        <div className="flex items-center justify-between rounded bg-white px-2 py-1 text-[10px] font-extrabold text-black" style={{ boxShadow: `inset 0 -3px 0 ${color}` }}>
          <span>{product.grader}</span>
          <span className="truncate px-1 font-semibold text-neutral-500">{product.number}</span>
          <span>{product.grade}</span>
        </div>
        <div className="flex-1">{slot}</div>
      </div>
    );
  }
  if (product.type === "sealed") {
    return <div className="aspect-[5/7] w-full p-[6%]"><div className="h-full shadow-lg rounded-md">{slot}</div></div>;
  }
  return <div className="aspect-[5/7] w-full">{slot}</div>;
}
