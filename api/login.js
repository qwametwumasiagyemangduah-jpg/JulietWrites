const { safeEqual, setSession, sameOrigin } = require("../lib/auth");

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  if (!sameOrigin(req)) return res.status(403).json({ error: "Request origin could not be verified." });

  const ownerPassword = process.env.ADMIN_PASSWORD;
  const julietPassword = process.env.JULIET_ADMIN_PASSWORD;
  if (!process.env.SESSION_SECRET || (!ownerPassword && !julietPassword)) {
    return res.status(503).json({ error: "The writer login has not been configured yet." });
  }

  const password = req.body && req.body.password;
  if (typeof password !== "string") return res.status(401).json({ error: "That password is not correct." });

  const isOwner = Boolean(ownerPassword) && safeEqual(password, ownerPassword);
  const isJuliet = Boolean(julietPassword) && safeEqual(password, julietPassword);
  if (!isOwner && !isJuliet) return res.status(401).json({ error: "That password is not correct." });

  setSession(res, isJuliet ? "juliet" : "owner");
  return res.status(200).json({ ok: true, role: isJuliet ? "juliet" : "owner" });
};
