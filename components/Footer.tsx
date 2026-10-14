import Link from "next/link";
import { brand, brandName } from "@/lib/brand";
import { Logo } from "./Logo";

const Ph = ({ children }: { children: React.ReactNode }) => <span className="placeholder px-1">{children}</span>;

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-surface pb-28 pt-12 md:pb-12">
      <div className="wrap grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-sm text-sm text-muted">
            {brand.aboutShort ?? <Ph>About us: who you are, where you&apos;re based, why you started. 2–3 sentences.</Ph>}
          </p>
          {brand.reviews ? (
            <p className="text-sm font-semibold">★★★★★ {brand.reviews.rating} from {brand.reviews.count} reviews on {brand.reviews.source}</p>
          ) : (
            <p className="text-sm"><Ph>★ Review score, e.g. “4.9 from 200+ eBay reviews”</Ph></p>
          )}
          <div className="flex flex-wrap gap-2 text-sm font-bold">
            {brand.instagram ? <a className="pill" href={`https://instagram.com/${brand.instagram}`}>Instagram</a> : <span className="pill placeholder">Instagram</span>}
            {brand.tiktok ? <a className="pill" href={`https://tiktok.com/@${brand.tiktok}`}>TikTok</a> : <span className="pill placeholder">TikTok</span>}
            {brand.ebayStore && <a className="pill" href={brand.ebayStore}>eBay</a>}
          </div>
        </div>
        <FooterCol title="Shop" links={[["Pokémon singles", "/collections/pokemon-singles"], ["One Piece singles", "/collections/one-piece-singles"], ["Graded slabs", "/collections/graded"], ["Sealed", "/collections/sealed"], ["Just listed", "/collections/new"]]} />
        <FooterCol title="Help" links={[["Sell to us", "/sell"], ["Search", "/search"], ["Shipping & returns", "/brand#policies"], ["Condition guide", "/brand#policies"]]} />
        <div className="space-y-2 text-sm">
          <h4 className="font-display text-base font-bold">Get in touch</h4>
          <p>{brand.email ?? <Ph>hello@yourdomain.co.uk</Ph>}</p>
          <p className="text-muted">Posted from {brand.postedFrom ?? <Ph>your town</Ph>}, UK</p>
        </div>
      </div>
      <div className="wrap mt-10 space-y-1.5 border-t border-line pt-6 text-xs text-muted">
        <p>
          © 2026 {brand.companyName ?? <Ph>Company name</Ph>}
          {" · "}Company no. {brand.companyNumber ?? <Ph>00000000</Ph>}
          {" · "}{brand.address ?? <Ph>Registered address</Ph>}
        </p>
        <p>Pokémon is a trademark of Nintendo, Creatures and GAME FREAK. One Piece is a trademark of Eiichiro Oda/Shueisha/Toei Animation/Bandai. {brandName} is not affiliated with or endorsed by them.</p>
        <p>Secure checkout by Shopify · Visa · Mastercard · Amex · Apple Pay · Google Pay · PayPal · Shop Pay</p>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div className="space-y-2 text-sm">
      <h4 className="font-display text-base font-bold">{title}</h4>
      <ul className="space-y-1.5">{links.map(([l, h]) => <li key={l}><Link href={h} className="hover:underline">{l}</Link></li>)}</ul>
    </div>
  );
}
