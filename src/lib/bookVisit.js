// src/lib/bookVisit.js
//
// Opening either book page (The Collective or Understanding Autoimmunity)
// adds one to BOTH "books distributed" counters, once per browser session.
// Returns the current value of every counter.

const KEYS = ["collective-books", "understanding-books"];
let pending = null;

function seen(k) { try { return sessionStorage.getItem("books-counted-" + k) === "1"; } catch { return false; } }
function mark(k) { try { sessionStorage.setItem("books-counted-" + k, "1"); } catch {} }

export function countBookVisit() {
  if (pending) return pending;
  pending = Promise.all(
    KEYS.map((k) =>
      fetch(`/api/counter?key=${k}` + (seen(k) ? "" : "&action=increment"), { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => { if (typeof d.value === "number") { mark(k); return [k, d.value]; } return [k, null]; })
        .catch(() => [k, null])
    )
  ).then((pairs) => { pending = null; return Object.fromEntries(pairs); });
  return pending;
}
