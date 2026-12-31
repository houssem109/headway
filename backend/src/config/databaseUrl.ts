// Shared by the API and prisma7.config.ts, so keep this file free of imports.

export function hasPasswordPlaceholder(value: string | undefined): boolean {
  return /\[YOUR[-_]PASSWORD\]|:YOUR[-_]PASSWORD@/i.test(value ?? "");
}

function encodePassword(password: string): string {
  try {
    // Keep a password that is already percent-encoded.
    return encodeURIComponent(decodeURIComponent(password));
  } catch {
    return encodeURIComponent(password);
  }
}

/** Returns a usable Postgres URL, or "" when it is missing or still has the placeholder. */
export function normalizeDatabaseUrl(value: string | undefined): string {
  const raw = (value ?? "").trim().replace(/^["']|["']$/g, "");
  if (!raw || hasPasswordPlaceholder(raw)) {
    return "";
  }

  // The password runs up to the last "@", so raw "@", "#" or "/" characters still work.
  const match = /^(postgres(?:ql)?:\/\/)([^:/@]+):(.*)@([^@]+)$/i.exec(raw);
  if (!match) {
    return raw;
  }

  const [, scheme, user, password = "", rest] = match;
  // People often keep the brackets from "[YOUR-PASSWORD]".
  const unwrapped = /^\[.+\]$/.test(password) ? password.slice(1, -1) : password;
  return `${scheme}${user}:${encodePassword(unwrapped)}@${rest}`;
}

export function isSupabaseHost(host: string): boolean {
  return /\.supabase\.(com|co)$/i.test(host);
}

/** Schema changes need a session connection, so move off Supabase's transaction pooler. */
export function toSessionUrl(value: string): string {
  if (!value) {
    return "";
  }

  try {
    const url = new URL(value);
    if (/\.pooler\.supabase\.com$/i.test(url.hostname) && url.port === "6543") {
      url.port = "5432";
      url.searchParams.delete("pgbouncer");
    }
    return url.toString();
  } catch {
    return value;
  }
}

export function resolveDatabaseUrls(source: Record<string, string | undefined>) {
  const pooled = normalizeDatabaseUrl(source.DATABASE_URL);
  const direct = normalizeDatabaseUrl(source.DIRECT_URL);
  return {
    databaseUrl: pooled || direct,
    directUrl: toSessionUrl(direct || pooled),
  };
}
