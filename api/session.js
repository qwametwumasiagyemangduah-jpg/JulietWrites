const { getSession } = require("../lib/auth");
module.exports = function handler(req,res) {
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="GET") return res.status(405).json({error:"Method not allowed."});
  const session=getSession(req);
  if(!session) return res.status(401).json({error:"Please sign in."});
  return res.status(200).json({ok:true,role:session.role||"owner"});
};
