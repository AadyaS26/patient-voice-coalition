// src/pages/UnderstandingAutoimmunity.jsx
//
// The Understanding Autoimmunity book series: every volume is shown on this one
// page, readable in the browser, with one shared "books distributed" counter.
//
// Counter: one shared Redis number (key "understanding-books") served by the
// existing /api/counter endpoint (the Vercel Hobby plan allows at most 12 files
// in /api). Opening the page adds one, once per browser session; crawlers are
// ignored server-side. To add printed copies you've handed out, change PRINTED_COPIES.
//
// To add a volume: put its PDF in public/understanding-autoimmunity/ and add a
// line to VOLUMES below. To show a "Buy on Amazon" link, paste it into `amazon`.

import React, { useEffect, useState } from "react";
import Nav from "../components/Nav";

const FONT_IMPORT = `@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;500;600&display=swap');`;
const NAVY = "#1B2A4A", CREAM = "#FAF8F3", MUTED = "#6b6b6b", LINE = "#e6e0d2";
const SERIF = "'Fraunces', Georgia, serif", SANS = "'Inter', -apple-system, sans-serif";

const COUNTER_KEY = "understanding-books";
const PRINTED_COPIES = 0;

const VOLUMES = [
  { n: 1, title: "Your Immune System, Explained", pdf: "/understanding-autoimmunity/Understanding_Autoimmunity_Vol1.pdf", file: "Understanding_Autoimmunity_Vol1.pdf", amazon: "" },
  { n: 2, title: "Understanding Autoimmune Diseases", pdf: "/understanding-autoimmunity/Understanding_Autoimmunity_Vol2.pdf", file: "Understanding_Autoimmunity_Vol2.pdf", amazon: "" },
  { n: 3, title: "Understanding Type 1 Diabetes", pdf: "/understanding-autoimmunity/Understanding_Autoimmunity_Vol3.pdf", file: "Understanding_Autoimmunity_Vol3.pdf", amazon: "" },
  { n: 0, title: "Celiac Disease 101", pdf: "/understanding-autoimmunity/Celiac_Disease_101.pdf", file: "Celiac_Disease_101.pdf", amazon: "" },
  { n: 4, title: "Understanding Lupus", pdf: "/understanding-autoimmunity/Understanding_Autoimmunity_Vol4.pdf", file: "Understanding_Autoimmunity_Vol4.pdf", amazon: "" },
];

function BooksCount() {
  const [online, setOnline] = useState(null);
  useEffect(() => {
    const sessionKey = "counted-" + COUNTER_KEY;
    let counted = false;
    try { counted = sessionStorage.getItem(sessionKey) === "1"; } catch {}
    const url = `/api/counter?key=${COUNTER_KEY}` + (counted ? "" : "&action=increment");
    fetch(url, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.value === "number") setOnline(d.value);
        try { sessionStorage.setItem(sessionKey, "1"); } catch {}
      })
      .catch(() => {});
    const poll = setInterval(() => {
      fetch(`/api/counter?key=${COUNTER_KEY}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => typeof d.value === "number" && setOnline(d.value))
        .catch(() => {});
    }, 30000);
    return () => clearInterval(poll);
  }, []);
  const total = online == null ? null : online + PRINTED_COPIES;
  return (
    <div aria-live="polite" style={{ textAlign: "right" }}>
      <div style={{ fontFamily: SERIF, fontSize: 40, fontWeight: 500, color: NAVY, lineHeight: 1 }}>{total == null ? "—" : total.toLocaleString()}</div>
      <div style={{ fontFamily: SANS, fontSize: 12, letterSpacing: 1.5, textTransform: "uppercase", color: MUTED, marginTop: 4 }}>Books distributed</div>
    </div>
  );
}

export default function UnderstandingAutoimmunity() {
  return (
    <div style={{ background: CREAM, minHeight: "100vh" }}>
      <style>{FONT_IMPORT}{`
        @media (max-width: 760px) { .col-frame { display: none; } .col-mobile { display: block !important; } }
      `}</style>
      <Nav />
      <main style={{ maxWidth: 960, margin: "0 auto", padding: "48px 24px 80px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16, marginBottom: 36 }}>
          <h1 style={{ fontFamily: SERIF, fontWeight: 500, fontSize: 38, color: NAVY, margin: 0 }}>Understanding Autoimmunity</h1>
          <BooksCount />
        </div>

        {VOLUMES.map((v, i) => (
          <section key={v.n} style={{ marginTop: i === 0 ? 0 : 64 }}>
            <h2 style={{ fontFamily: SERIF, fontWeight: 500, fontSize: 26, color: NAVY, margin: "0 0 16px" }}>{v.n ? `Volume ${v.n}: ` : ""}{v.title}</h2>

            <div className="col-frame" style={{ border: `1px solid ${LINE}`, background: "#fff" }}>
              <iframe title={`${v.title} (PDF)`} src={`${v.pdf}#view=FitH`} loading="lazy" style={{ display: "block", width: "100%", height: "min(88vh, 900px)", border: 0 }} />
            </div>
            <div className="col-mobile" style={{ display: "none" }}>
              <a href={v.pdf} target="_blank" rel="noreferrer" style={{ display: "inline-block", background: NAVY, color: "#fff", textDecoration: "none", fontFamily: SANS, fontWeight: 600, fontSize: 15, padding: "12px 20px", borderRadius: 8 }}>Open the book</a>
            </div>

            <p style={{ fontFamily: SANS, fontSize: 14, margin: "14px 0 0", display: "flex", gap: 20, flexWrap: "wrap" }}>
              {v.amazon && <a href={v.amazon} target="_blank" rel="noreferrer" style={{ color: NAVY, fontWeight: 600 }}>Buy on Amazon</a>}
              <a href={v.pdf} download={v.file} style={{ color: NAVY, fontWeight: 600 }}>Download PDF</a>
            </p>
          </section>
        ))}
      </main>
    </div>
  );
}
