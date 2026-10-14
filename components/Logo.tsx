import Image from "next/image";
import { brand, brandName } from "@/lib/brand";

/** Uses /public logo when set, otherwise a stand-in monogram (two fanned cards + initials). */
export function Logo({ size = 40, light = false }: { size?: number; light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5 min-w-0">
      {brand.logo ? (
        <Image src={brand.logo} alt="" width={size} height={size} className="rounded-xl" />
      ) : (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="flex-none">
          <rect width="40" height="40" rx="11" fill="var(--primary)" />
          <rect x="9" y="8" width="15" height="21" rx="2.5" fill="var(--highlight)" transform="rotate(-12 16 18)" />
          <rect x="15" y="10" width="15" height="21" rx="2.5" fill="#fff" transform="rotate(8 22 20)" />
          <text x="22.6" y="25" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--primary)" fontFamily="system-ui" transform="rotate(8 22 20)">
            {brand.shortName}
          </text>
        </svg>
      )}
      <span
        className={`font-display font-extrabold text-xl truncate ${light ? "text-white" : ""} ${brand.name ? "" : "placeholder px-1"}`}
        title={brand.name ? undefined : "Brand name goes here (lib/brand.ts)"}
      >
        {brandName}
      </span>
    </span>
  );
}
