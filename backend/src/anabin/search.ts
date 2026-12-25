export function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u064b-\u065f\u0654\u0655]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, " ")
    .trim();
}

const RAW_ALIASES: Record<string, string> = {
  انفو: "info",
  اعلامية: "info",
  الإعلامية: "info",
  الاعلامية: "info",
  master: "maste",
  maths: "math",
  المنستير: "monastir",
  تونس: "tunis",
  صفاقس: "sfax",
  اسبيريت: "esprit",
  إسبريت: "esprit",
  اسبريت: "esprit",
};

const ALIASES = Object.fromEntries(
  Object.entries(RAW_ALIASES).map(([key, value]) => [normalizeSearch(key), value]),
);

export function searchTokens(value: string): string[] {
  return normalizeSearch(value)
    .split(" ")
    .filter(Boolean)
    .map((word) => ALIASES[word] || word);
}

export function matchesSearch(haystack: string, query: string): boolean {
  const tokens = searchTokens(query);
  if (!tokens.length) {
    return true;
  }

  const normalized = normalizeSearch(haystack);
  return tokens.every((token) => normalized.includes(token));
}
