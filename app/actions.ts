"use server";

import { shopifyCheckoutUrl, shopifyEnabled } from "@/lib/shopify";

export async function startCheckout(lines: { variantId: string; quantity: number }[]): Promise<{ url?: string; error?: string }> {
  if (!lines.length) return { error: "Your basket is empty." };
  if (!shopifyEnabled) return { error: "Checkout opens once Shopify is connected. This preview uses sample stock." };
  try {
    return { url: await shopifyCheckoutUrl(lines) };
  } catch (e) {
    console.error(e);
    return { error: "Some items have just sold out. Refresh the basket and try again." };
  }
}

export type SellSubmission = { name: string; email: string; payout: "cash" | "credit"; notes: string; items: { title: string; condition: string; qty: number; offer: number }[] };

export async function submitSellList(data: SellSubmission): Promise<{ ok: boolean; error?: string }> {
  if (!data.email.includes("@")) return { ok: false, error: "Enter an email address so we can send your confirmed offer." };
  if (!data.items.length) return { ok: false, error: "Add at least one card." };
  // TODO (Phase 4): email the owner + customer via Resend and store in the admin queue.
  console.log("Sell-to-us submission", JSON.stringify(data));
  return { ok: true };
}
