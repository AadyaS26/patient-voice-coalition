// src/pages/Podcast.jsx
//
// Podcast episodes, embedded from YouTube, stacked on one page.
// To rename an episode, change its `title`. To add one, copy a line and
// use the part of the YouTube link after "v=" as `id` (start = seconds, optional).

import React, { useEffect, useState } from "react";
import Nav from "../components/Nav";

const FONT_IMPORT = `@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;500;600&display=swap');`;
const NAVY = "#1B2A4A", CREAM = "#FAF8F3", MUTED = "#6b6b6b", LINE = "#e6e0d2";
const SERIF = "'Fraunces', Georgia, serif", SANS = "'Inter', -apple-system, sans-serif";

const EPISODES = [
  { title: "Episode 1", id: "PQwHTHQlD_E", start: 158 },
  { title: "Episode 2", id: "XCmpv1u_kAs" },
  { title: "Episode 3", id: "gXTEB4ntz98" },
  { title: "Episode 4", id: "cZVMUHB68_Q" },
  { title: "Episode 5", id: "M_4WtHY_8d8" },
  { title: "Episode 6", id: "q09cHgBEe9g" },
  { title: "Episode 7", id: "JPDDqMWR-tM" },
  { title: "Episode 8", id: "KzRgTbHo0IU" },
  { title: "Episode 9", id: "ELUGPHZw4ZQ" },
  { title: "Episode 10", id: "-O7cDhXrT_o" },
];

// Total views = YouTube views of every episode + visits to this page on our own
// site (every visit counts, repeat visits too; crawlers are ignored by the server).
function useTotalViews() {
  const [total, setTotal] = useState(undefined); // undefined = loading, null = unavailable
  useEffect(() => {
    const ids = EPISODES.map((e) => e.id).join(",");
    const site = fetch("/api/counter?key=podcast-visits&action=increment", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => (typeof d.value === "number" ? d.value : null))
      .catch(() => null);
    const yt = fetch(`/api/counter?yt=${ids}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => (typeof d.total === "number" ? d.total : null))
      .catch(() => null);
    Promise.all([site, yt]).then(([s, y]) => setTotal(s == null && y == null ? null : (s || 0) + (y || 0)));
  }, []);
  return total;
}

export default function Podcast() {
  const views = useTotalViews();
  return (
    <div style={{ background: CREAM, minHeight: "100vh" }}>
      <style>{FONT_IMPORT}</style>
      <Nav />
      <main style={{ maxWidth: 960, margin: "0 auto", padding: "48px 24px 80px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16, marginBottom: 28 }}>
          <h1 style={{ fontFamily: SERIF, fontWeight: 500, fontSize: 38, color: NAVY, margin: 0 }}>Podcast</h1>
          {views !== null && (
            <div aria-live="polite" style={{ textAlign: "right" }}>
              <div style={{ fontFamily: SERIF, fontSize: 40, fontWeight: 500, color: NAVY, lineHeight: 1 }}>{views === undefined ? "—" : views.toLocaleString()}</div>
              <div style={{ fontFamily: SANS, fontSize: 12, letterSpacing: 1.5, textTransform: "uppercase", color: MUTED, marginTop: 4 }}>Total views</div>
            </div>
          )}
        </div>

        {EPISODES.map((e, i) => (
          <section key={e.id} style={{ marginTop: i === 0 ? 0 : 48 }}>
            <h2 style={{ fontFamily: SERIF, fontWeight: 500, fontSize: 24, color: NAVY, margin: "0 0 14px" }}>{e.title}</h2>
            <div style={{ position: "relative", width: "100%", paddingBottom: "56.25%", border: `1px solid ${LINE}`, background: "#000" }}>
              <iframe
                title={e.title}
                src={`https://www.youtube-nocookie.com/embed/${e.id}${e.start ? `?start=${e.start}` : ""}`}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
              />
            </div>
            <p style={{ fontFamily: SANS, fontSize: 14, margin: "12px 0 0" }}>
              <a href={`https://www.youtube.com/watch?v=${e.id}`} target="_blank" rel="noreferrer" style={{ color: NAVY, fontWeight: 600 }}>Watch on YouTube</a>
            </p>
          </section>
        ))}
      </main>
    </div>
  );
}
