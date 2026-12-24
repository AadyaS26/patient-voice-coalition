// Real, shared counter storage — works across every visitor and every device,
// unlike the old localStorage-based version which only ever counted the
// person currently looking at their own browser.
//
// Requires a Redis database connected via Vercel's Storage tab (Marketplace →
// Upstash Redis → Connect Project). Once connected, Vercel automatically
// injects the right environment variables — no manual .env setup needed for
// production.

import { Redis } from "@upstash/redis";

const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
});

// Only these two keys are allowed — keeps this from becoming an endpoint
// that lets anyone write arbitrary values to arbitrary keys.
const ALLOWED_KEYS = ["people-impacted", "letters-sent", "bills-explained", "advocates-trained", "pcw-visits", "collective-books", "understanding-books", "understanding-books-2", "podcast-visits"];

// ---------------------------------------------------------------------------
// Patients Can't Wait numbers live in this same file (as /api/counter?pcw=1)
// because the Vercel Hobby plan allows at most 12 files in /api.
//
// GET  /api/counter?pcw=1                                       -> dashboard numbers
// POST /api/counter?pcw=1  {action:"complete", pre, post, order, ch}
// POST /api/counter?pcw=1  {action:"package", condition}
// POST /api/counter?pcw=1  {action:"rate", rating}
// Stores only counts and score totals. No names, emails, IPs or answers.
// ---------------------------------------------------------------------------
const CONDITIONS = ["celiac", "lupus", "ibd", "t1d", "thyroid", "arthritis", "other"];
const QUESTIONS = 5;

const isScore = (n) => Number.isInteger(n) && n >= 0 && n <= QUESTIONS;
const cleanChapter = (ch) =>
  typeof ch === "string" && /^[A-Za-z0-9-]{1,24}$/.test(ch) ? ch.toUpperCase() : null;

async function pcwHandler(req, res) {

  try {
    if (req.method === "GET") {
      const [visits, completions, preSum, postSum, packages, helpfulSum, helpfulCount, top, byCondition] = await Promise.all([
        redis.get("pcw-visits"),
        redis.get("pcw-completions"),
        redis.get("pcw-pre-sum"),
        redis.get("pcw-post-sum"),
        redis.get("pcw-packages"),
        redis.get("pcw-helpful-sum"),
        redis.get("pcw-helpful-count"),
        redis.zrange("pcw-chapters", 0, 4, { rev: true, withScores: true }),
        redis.mget(...CONDITIONS.map((c) => `pcw-packages:${c}`)),
      ]);

      const done = Number(completions) || 0;
      // Average gain in points out of 100 (5 questions, 20 points each).
      const avgGain = done ? Math.round((((Number(postSum) || 0) - (Number(preSum) || 0)) / done) * 20) : null;
      const avgPre = done ? Math.round(((Number(preSum) || 0) / done) * 20) : null;
      const avgPost = done ? Math.round(((Number(postSum) || 0) / done) * 20) : null;
      const ratings = Number(helpfulCount) || 0;

      const leaderboard = [];
      for (let i = 0; i < (top || []).length; i += 2) {
        leaderboard.push({ chapter: top[i], completions: Number(top[i + 1]) });
      }

      return res.status(200).json({
        visits: Number(visits) || 0,
        completions: done,
        avgPre,
        avgPost,
        avgGain,
        packagesOpened: Number(packages) || 0,
        packagesByCondition: Object.fromEntries(CONDITIONS.map((c, i) => [c, Number(byCondition?.[i]) || 0])),
        helpfulAvg: ratings ? Math.round(((Number(helpfulSum) || 0) / ratings) * 10) / 10 : null,
        helpfulCount: ratings,
        leaderboard,
      });
    }

    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return res.status(405).json({ error: "Method not allowed" });
    }

    const body = req.body || {};

    if (body.action === "complete") {
      const pre = Number(body.pre);
      const post = Number(body.post);
      if (!isScore(pre) || !isScore(post)) return res.status(400).json({ error: "Bad scores" });
      const order = body.order === "BA" ? "BA" : "AB";
      const ch = cleanChapter(body.ch);

      const ops = [
        redis.incr("pcw-completions"),
        redis.incrby("pcw-pre-sum", pre),
        redis.incrby("pcw-post-sum", post),
        // Kept by order so you can check the two question sets are equally hard.
        redis.incr(`pcw-completions:${order}`),
        redis.incrby(`pcw-pre-sum:${order}`, pre),
        redis.incrby(`pcw-post-sum:${order}`, post),
        redis.incr(`pcw-completions:${new Date().toISOString().slice(0, 10)}`),
      ];
      if (ch) ops.push(redis.zincrby("pcw-chapters", 1, ch));
      await Promise.all(ops);
      return res.status(200).json({ ok: true });
    }

    if (body.action === "package") {
      const condition = CONDITIONS.includes(body.condition) ? body.condition : "other";
      const [total] = await Promise.all([
        redis.incr("pcw-packages"),
        redis.incr(`pcw-packages:${condition}`),
        redis.incr(`pcw-packages:${new Date().toISOString().slice(0, 10)}`),
      ]);
      return res.status(200).json({ ok: true, total });
    }

    if (body.action === "rate") {
      const rating = Number(body.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: "Bad rating" });
      await Promise.all([redis.incrby("pcw-helpful-sum", rating), redis.incr("pcw-helpful-count")]);
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: "Unknown action" });
  } catch (err) {
    console.error("pcw api error", err);
    return res.status(500).json({ error: "Storage error" });
  }
}

// ---------------------------------------------------------------------------
// Podcast total views (as /api/counter?yt=ID1,ID2,...). Adds up the public view
// counts of the YouTube videos using the free YouTube Data API. Needs one
// environment variable in Vercel: YOUTUBE_API_KEY. The answer is cached in
// Redis for 10 minutes so the API quota is never an issue.
// ---------------------------------------------------------------------------
async function youtubeViews(req, res) {
  const ids = String(req.query.yt).split(",").map((x) => x.trim()).filter((x) => /^[\w-]{11}$/.test(x)).slice(0, 25);
  if (!ids.length) return res.status(400).json({ error: "No valid video ids" });
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) return res.status(200).json({ total: null, error: "YOUTUBE_API_KEY not set" });
  const cacheKey = "yt-views:" + ids.slice().sort().join(",");
  try {
    const cached = await redis.get(cacheKey);
    if (cached && typeof cached === "object" && typeof cached.total === "number") return res.status(200).json(cached);
  } catch {}
  try {
    const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${ids.join(",")}&key=${apiKey}`);
    const j = await r.json();
    if (!r.ok || !Array.isArray(j.items)) return res.status(200).json({ total: null, error: "YouTube API error" });
    const videos = {};
    let total = 0;
    for (const it of j.items) {
      const v = Number(it.statistics && it.statistics.viewCount) || 0;
      videos[it.id] = v;
      total += v;
    }
    const out = { total, videos };
    try { await redis.set(cacheKey, out, { ex: 600 }); } catch {}
    return res.status(200).json(out);
  } catch (err) {
    return res.status(200).json({ total: null, error: "YouTube fetch failed" });
  }
}

export default async function handler(req, res) {
  const { key, action } = req.query;

  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.query.pcw) return pcwHandler(req, res);
  if (req.query.yt) return youtubeViews(req, res);

  if (!key || !ALLOWED_KEYS.includes(key)) {
    return res.status(400).json({ error: "Missing or unknown key" });
  }

  try {
    if (action === "increment") {
      // Books-distributed counters: don't count crawlers or link-preview bots.
      if ((key === "collective-books" || key === "podcast-visits" || key.startsWith("understanding-books")) && /bot|crawl|spider|preview|slurp|facebookexternalhit|headless/i.test(req.headers["user-agent"] || "")) {
        return res.status(200).json({ key, value: Number((await redis.get(key)) || 0), skipped: true });
      }
      const value = await redis.incr(key);
      return res.status(200).json({ key, value });
    }

    const value = (await redis.get(key)) || 0;
    return res.status(200).json({ key, value: Number(value) });
  } catch (err) {
    return res.status(500).json({ error: "Storage error", detail: String(err) });
  }
}
