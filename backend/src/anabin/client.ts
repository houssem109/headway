import { TUNISIA_COUNTRY_ID } from "./types.js";

const ANABIN_ORIGIN = "https://anabin.kmk.org";
const REQUEST_TIMEOUT_MS = 20_000;
const LIST_TIMEOUT_MS = 60_000;

export class AnabinRequestError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

function countryFilter() {
  return JSON.stringify({
    $and: [{ $or: [{ country: { $oid: TUNISIA_COUNTRY_ID } }] }],
  });
}

export async function fetchAnabinJson<T>(path: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${ANABIN_ORIGIN}${path}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "Headaway Anabin sync for Tunisian student document preparation",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new AnabinRequestError(`Anabin returned ${response.status} for ${path}`, response.status);
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof AnabinRequestError) {
      throw error;
    }

    const aborted = error instanceof Error && error.name === "AbortError";
    throw new AnabinRequestError(
      aborted ? `Anabin timed out for ${path}` : `Anabin could not be reached for ${path}`,
    );
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTunisiaPage(
  kind: "degree" | "institution",
  offset: number,
  limit: number,
): Promise<{ rows: Record<string, unknown>[]; total: number }> {
  const sort = encodeURIComponent(JSON.stringify({ originName: 1 }));
  const filter = encodeURIComponent(countryFilter());
  const path = `/api/public/${kind}?sort=${sort}&filter=${filter}&limit=${limit}&offset=${offset}&search=&reference=true`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LIST_TIMEOUT_MS);

  try {
    const response = await fetch(`https://anabin.kmk.org${path}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "Headaway Anabin sync for Tunisian student document preparation",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new AnabinRequestError(`Anabin returned ${response.status} for ${path}`, response.status);
    }

    const data = (await response.json()) as unknown;
    return {
      rows: Array.isArray(data) ? (data as Record<string, unknown>[]) : [],
      total: Number(response.headers.get("total-results") || 0),
    };
  } catch (error) {
    if (error instanceof AnabinRequestError) {
      throw error;
    }
    const aborted = error instanceof Error && error.name === "AbortError";
    throw new AnabinRequestError(
      aborted ? `Anabin timed out for ${path}` : `Anabin could not be reached for ${path}`,
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchTunisiaList(kind: "degree" | "institution"): Promise<Record<string, unknown>[]> {
  const limit = 100;
  const first = await fetchTunisiaPage(kind, 0, limit);
  const offsets: number[] = [];
  for (let offset = limit; offset < first.total; offset += limit) {
    offsets.push(offset);
  }

  const pages = await mapPool(offsets, 3, (offset) => fetchTunisiaPage(kind, offset, limit));
  return [first.rows, ...pages.map((page) => page.rows)].flat();
}

export async function fetchTunisiaCertificates(): Promise<Record<string, unknown>[]> {
  const filter = encodeURIComponent(countryFilter());
  const data = await fetchAnabinJson<unknown>(
    `/api/public/certificates?filter=${filter}&reference=true`,
    LIST_TIMEOUT_MS,
  );
  return Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
}

export async function fetchAnabinDetail(
  type: "degree" | "institution" | "bac",
  id: string,
): Promise<Record<string, unknown>> {
  const path =
    type === "degree"
      ? `/api/public/degree/${id}/?reference=true`
      : type === "institution"
        ? `/api/public/institution/${id}?reference=true`
        : `/api/public/certificates/${id}?reference=true`;
  const data = await fetchAnabinJson<unknown>(path);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new AnabinRequestError("Anabin returned an unexpected fiche.");
  }
  return data as Record<string, unknown>;
}

export async function mapPool<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function run() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      const item = items[index];
      if (item === undefined) {
        continue;
      }
      results[index] = await worker(item);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => run());
  await Promise.all(workers);
  return results;
}
