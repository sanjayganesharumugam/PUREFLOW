const allowedOrigins = new Set([
  "https://pureflow-app-rouge.vercel.app",
  "capacitor://localhost",
  "https://localhost",
  "http://localhost",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

export function applyApiCors(req, res) {
  const origin = req.headers.origin;
  res.setHeader("Vary", "Origin");

  if (origin) {
    if (!allowedOrigins.has(origin)) {
      res.status(403).json({ error: "This app origin is not allowed." });
      return false;
    }

    res.setHeader("Access-Control-Allow-Origin", origin);
  }

  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.setHeader("Access-Control-Max-Age", "86400");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return false;
  }

  return true;
}
