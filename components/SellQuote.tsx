"use client";

import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { gbp } from "@/lib/format";
import { submitSellList } from "@/app/actions";

type Card = { id: string; label: string; market: number; graded: boolean };
const COND = { NM: ["Near Mint", 1], LP: ["Lightly Played", 0.85], MP: ["Moderately Played", 0.65], HP: ["Heavily Played", 0.45] } as const;
type Cond = keyof typeof COND;

export function SellQuote({ cards, cashPct, creditPct }: { cards: Card[]; cashPct: number; creditPct: number }) {
  const [query, setQuery] = useState("");
  const [cond, setCond] = useState<Cond>("NM");
  const [qty, setQty] = useState(1);
  const [list, setList] = useState<{ card: Card; cond: Cond; qty: number }[]>([]);
  const [payout, setPayout] = useState<"cash" | "credit">("credit");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const matches = query.length > 1 ? cards.filter((c) => c.label.toLowerCase().includes(query.toLowerCase())).slice(0, 6) : [];
  const value = (l: (typeof list)[number]) => l.card.market * (l.card.graded ? 1 : COND[l.cond][1]) * l.qty;
  const total = list.reduce((a, l) => a + value(l), 0);
  const pct = payout === "cash" ? cashPct : creditPct;

  const add = (card: Card) => { setList([...list, { card, cond, qty }]); setQuery(""); setQty(1); };

  const submit = (form: FormData) =>
    start(async () => {
      const r = await submitSellList({
        name: String(form.get("name")), email: String(form.get("email")), notes: String(form.get("notes")), payout,
        items: list.map((l) => ({ title: l.card.label, condition: l.card.graded ? "Graded" : l.cond, qty: l.qty, offer: +(value(l) * pct / 100).toFixed(2) })),
      });
      setMsg(r.ok ? { ok: true, text: "Thanks. We'll email your confirmed offer and posting instructions within one working day." } : { ok: false, text: r.error ?? "Something went wrong." });
      if (r.ok) setList([]);
    });

  return (
    <div className="grid items-start gap-6 md:grid-cols-[1.2fr_1fr]">
      <div className="space-y-4 rounded-2xl border border-line bg-surface p-5">
        <label className="block text-sm font-bold" htmlFor="sell-q">1. Find your card</label>
        <div className="relative">
          <input id="sell-q" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. Umbreon, Charizard 4/102, OP05-119" className="w-full rounded-xl border border-line bg-sunk px-4 py-3" autoComplete="off" />
          {matches.length > 0 && (
            <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
              {matches.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => add(c)} className="flex w-full justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-sunk">
                    <span className="truncate">{c.label}</span><span className="flex-none text-muted">mkt {gbp(c.market)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex flex-wrap gap-4">
          <label className="text-sm font-bold">2. Condition
            <select value={cond} onChange={(e) => setCond(e.target.value as Cond)} className="mt-1 block rounded-xl border border-line bg-sunk px-3 py-2.5 font-normal">
              {Object.entries(COND).map(([k, [name]]) => <option key={k} value={k}>{name}</option>)}
            </select>
          </label>
          <label className="text-sm font-bold">Qty
            <input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, +e.target.value || 1))} className="mt-1 block w-20 rounded-xl border border-line bg-sunk px-3 py-2.5 font-normal" />
          </label>
        </div>
        <p className="text-xs text-muted">Pick a card from the suggestions to add it. Can&apos;t find it? Add it in the notes and we&apos;ll price it by hand.</p>
      </div>

      <form action={submit} className="space-y-4 rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-xl font-bold">Your offer</h2>
        {list.length ? (
          <ul className="divide-y divide-line">
            {list.map((l, i) => (
              <li key={i} className="flex items-center gap-3 py-2 text-sm">
                <span className="min-w-0 flex-1"><b className="block truncate">{l.card.label}</b><span className="text-muted">{l.qty} × {l.card.graded ? "Graded" : COND[l.cond][0]}</span></span>
                <b>{gbp((value(l) * pct) / 100)}</b>
                <button type="button" onClick={() => setList(list.filter((_, j) => j !== i))} aria-label="Remove" className="rounded-full p-1 hover:bg-sunk"><X size={16} /></button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Cards you add appear here with our offer.</p>
        )}
        <div className="grid grid-cols-2 gap-2">
          {(["credit", "cash"] as const).map((p) => (
            <button key={p} type="button" onClick={() => setPayout(p)} className={`rounded-xl border-2 p-3 text-left ${payout === p ? "border-primary bg-primary/5" : "border-line"}`}>
              <span className="block text-xs font-bold uppercase text-muted">{p === "cash" ? `Cash · ${cashPct}%` : `Store credit · ${creditPct}%`}</span>
              <span className="font-display text-2xl font-extrabold">{gbp((total * (p === "cash" ? cashPct : creditPct)) / 100)}</span>
            </button>
          ))}
        </div>
        <input name="name" placeholder="Your name" className="w-full rounded-xl border border-line bg-sunk px-4 py-2.5" />
        <input name="email" type="email" required placeholder="Email address" className="w-full rounded-xl border border-line bg-sunk px-4 py-2.5" />
        <textarea name="notes" rows={2} placeholder="Anything else? Bulk, sealed, cards not listed…" className="w-full rounded-xl border border-line bg-sunk px-4 py-2.5" />
        <button disabled={pending || !list.length} className="btn w-full py-3">{pending ? "Sending…" : "Send my list"}</button>
        {msg && <p className={`rounded-xl p-3 text-sm font-semibold ${msg.ok ? "bg-good/10 text-good" : "bg-bad/10 text-bad"}`}>{msg.text}</p>}
        <p className="text-xs text-muted">Offers are confirmed once we&apos;ve checked the cards. Payment within 2 working days of them arriving.</p>
      </form>
    </div>
  );
}
