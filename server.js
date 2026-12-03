const http = require("http");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");

const PORT = 3000;
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (url.pathname.startsWith("/api/")) {
      const name = url.pathname.slice(5).replace(/[^\w-]/g, "");
      const file = path.join(__dirname, "api", name + ".js");
      if (!fs.existsSync(file)) {
        res.statusCode = 404;
        return res.end("Not found");
      }

      const chunks = [];
      for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString();
      try {
        req.body = raw ? JSON.parse(raw) : {};
      } catch {
        req.body = raw;
      }
      req.query = Object.fromEntries(url.searchParams);

      res.status = (c) => {
        res.statusCode = c;
        return res;
      };
      res.json = (o) => {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(o));
        return res;
      };
      res.send = (b) => {
        res.end(
          typeof b === "object" && !Buffer.isBuffer(b) ? JSON.stringify(b) : b,
        );
        return res;
      };

      try {
        const mod = await import(pathToFileURL(file).href);
        await (mod.default || mod)(req, res);
      } catch (e) {
        console.error(e);
        if (!res.headersSent) res.statusCode = 500;
        res.end(String(e.message));
      }
      return;
    }

    const rel =
      url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname);
    const filePath = path.join(__dirname, rel);
    if (
      !filePath.startsWith(__dirname) ||
      !fs.existsSync(filePath) ||
      fs.statSync(filePath).isDirectory()
    ) {
      res.statusCode = 404;
      return res.end("Not found");
    }
    res.setHeader(
      "Content-Type",
      types[path.extname(filePath)] || "application/octet-stream",
    );
    fs.createReadStream(filePath).pipe(res);
  })
  .listen(PORT, () => console.log(`http://localhost:${PORT}`));
