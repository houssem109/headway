const RESERVED_SLUGS = new Set(["institutions", "files"]);

export const SEED_STEP_SLUGS: Record<string, string> = {
  "11111111-1111-4111-8111-111111111111": "university",
  "22222222-2222-4222-8222-222222222222": "passport",
  "33333333-3333-4333-8333-333333333333": "financing",
  "44444444-4444-4444-8444-444444444444": "study-project",
  "55555555-5555-4555-8555-555555555555": "documents",
  "66666666-6666-4666-8666-666666666666": "profile",
  "77777777-7777-4777-8777-777777777777": "anabin-file",
  "88888888-8888-4888-8888-888888888888": "legalisation",
  "99999999-9999-4999-8999-999999999999": "language",
  "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa": "choose-university",
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb": "roadmap-financing",
  "cccccccc-cccc-4ccc-8ccc-cccccccccccc": "visa-online",
  "dddddddd-dddd-4ddd-8ddd-dddddddddddd": "tls-appointment",
  "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee": "consular-portal",
  "ffffffff-ffff-4fff-8fff-ffffffffffff": "visa-deposit",
};

export function slugifyStep(title: string) {
  const slug = title
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "step";
}

export function uniqueStepSlug(base: string, taken: Set<string>) {
  let slug = RESERVED_SLUGS.has(base) ? `${base}-step` : base;
  let suffix = 2;
  while (taken.has(slug)) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }
  return slug;
}

export function isReadableSlug(slug: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && !/^[0-9a-f]{32}$/.test(slug);
}
