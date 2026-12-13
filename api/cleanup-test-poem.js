const { neon } = require("@neondatabase/serverless");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  try {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_URL_NON_POOLING;
    if (!url) return res.status(500).json({ error: "Database is not configured." });
    const db = neon(url);
    const removed = await db`DELETE FROM published_poems
      WHERE slug = 'alleljah-20261213-a5e724'
      AND title = 'Hallelujah'
      RETURNING id, slug, title`;
    return res.status(200).json({ deleted: removed.length === 1, count: removed.length });
  } catch (error) {
    console.error("Temporary test-poem cleanup failed:", error);
    return res.status(500).json({ error: "Cleanup failed." });
  }
};
