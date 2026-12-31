const { neon } = require("@neondatabase/serverless");
const seedPoems = require("../data/poems.json");

const SITE = "https://julietwrites.vercel.app";

function xml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function dateOnly(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

function urlEntry(path, options = {}) {
  const lastmod = dateOnly(options.lastmod);
  return "<url><loc>" + xml(SITE + path) + "</loc>" +
    (lastmod ? "<lastmod>" + lastmod + "</lastmod>" : "") +
    "<changefreq>" + (options.changefreq || "weekly") + "</changefreq>" +
    "<priority>" + (options.priority || "0.7") + "</priority></url>";
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).send("Method not allowed.");

  try {
    const databaseUrl = process.env.DATABASE_URL ||
      process.env.POSTGRES_URL ||
      process.env.POSTGRES_URL_NON_POOLING;

    if (!databaseUrl) throw new Error("The poetry database is not configured.");

    const db = neon(databaseUrl);

    // Keep the sitemap aligned with the same table used by the publishing API.
    await db`CREATE TABLE IF NOT EXISTS published_poems (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL,
      title VARCHAR(120) NOT NULL,
      content TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ
    )`;

    // Preserve the original poems on a fresh database without overwriting published work.
    for (const poem of seedPoems) {
      await db`INSERT INTO published_poems (id, slug, title, content, created_at)
        VALUES (${poem.id}, ${poem.slug || poem.id}, ${poem.title}, ${poem.content}, ${poem.createdAt})
        ON CONFLICT (id) DO NOTHING`;
    }

    const poems = await db`SELECT slug, id, created_at AS "createdAt",
      updated_at AS "updatedAt"
      FROM published_poems
      ORDER BY created_at DESC`;

    const entries = [
      urlEntry("/", { priority: "1.0", changefreq: "weekly" }),
      urlEntry("/poems", { priority: "0.9", changefreq: "daily" }),
      urlEntry("/journal", { priority: "0.7", changefreq: "weekly" }),
      urlEntry("/about", { priority: "0.8", changefreq: "monthly" })
    ];

    for (const poem of poems) {
      const slug = poem.slug || poem.id;
      if (!slug) continue;
      entries.push(urlEntry("/poem/" + encodeURIComponent(slug), {
        lastmod: poem.updatedAt || poem.createdAt,
        priority: "0.8",
        changefreq: "monthly"
      }));
    }

    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=3600");
    res.setHeader("X-Content-Type-Options", "nosniff");

    return res.status(200).send(
      '<?xml version="1.0" encoding="UTF-8"?>\\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      entries.join("") +
      "</urlset>"
    );
  } catch (error) {
    console.error("JulietWrites sitemap:", error);
    res.setHeader("Cache-Control", "no-store");
    return res.status(503).send("Sitemap temporarily unavailable.");
  }
};
