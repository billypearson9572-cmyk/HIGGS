export const gbp = (n: number) =>
  "£" + n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const pctUnderMarket = (price: number, market?: number) =>
  market && market > price ? Math.round(((market - price) / market) * 100) : 0;
