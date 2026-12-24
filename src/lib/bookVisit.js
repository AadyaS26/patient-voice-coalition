// src/lib/bookVisit.js
//
// Every time someone opens either book page (The Collective or Understanding
// Autoimmunity), BOTH "books distributed" counters go up by one. This happens on
// every visit, including repeat visits by the same person. Crawlers are ignored
// by the server (api/counter.js). Returns the current value of every counter.

const KEYS = ["collective-books", "understanding-books"];
let pending = null;

export function countBookVisit() {
  // If both book pages mount at once, share one request instead of counting twice.
  if (pending) return pending;
  pending = Promise.all(
    KEYS.map((k) =>
      fetch(`/api/counter?key=${k}&action=increment`, { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => [k, typeof d.value === "number" ? d.value : null])
        .catch(() => [k, null])
    )
  ).then((pairs) => {
    setTimeout(() => { pending = null; }, 1500);
    return Object.fromEntries(pairs);
  });
  return pending;
}
