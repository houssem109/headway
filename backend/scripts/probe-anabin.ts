const filter = encodeURIComponent(
  JSON.stringify({
    $and: [{ $or: [{ country: { $oid: "6729e86c8dccc94e46b985c7" } }] }],
  }),
);
const sort = encodeURIComponent(JSON.stringify({ originName: 1 }));
const url = `https://anabin.kmk.org/api/public/degree?sort=${sort}&filter=${filter}&limit=50&offset=0&search=&reference=true`;
const started = Date.now();
const response = await fetch(url, {
  headers: { Accept: "application/json" },
});
const text = await response.text();
console.log(
  JSON.stringify({
    status: response.status,
    ms: Date.now() - started,
    bytes: text.length,
    total: response.headers.get("total-results"),
    start: text.slice(0, 40),
  }),
);
