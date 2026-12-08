// Local dev server with click-to-edit. Run: node scripts/edit-server.mjs  then open http://localhost:8080/?edit
import http from "node:http";
import fs from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".mp4": "video/mp4", ".svg": "image/svg+xml" };

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://x");
    if (req.method === "POST" && url.pathname === "/__save") {
      let body = "";
      for await (const c of req) { body += c; if (body.length > 1e6) throw new Error("too big"); }
      const obj = JSON.parse(body);
      await fs.writeFile(path.join(root, "content/site.json"), JSON.stringify(obj, null, 2) + "\n");
      res.writeHead(204).end();
      return;
    }
    let p = decodeURIComponent(url.pathname);
    if (p.endsWith("/")) p += "index.html";
    const file = path.join(root, p);
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    const stat = await fs.stat(file);
    const type = types[path.extname(file)] || "application/octet-stream";
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    if (range && stat.size) {
      const start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
      if (start > end || start >= stat.size) { res.writeHead(416, { "Content-Range": `bytes */${stat.size}` }).end(); return; }
      res.writeHead(206, { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${stat.size}`, "Content-Length": end - start + 1, "Accept-Ranges": "bytes", "Cache-Control": "no-store" });
      createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { "Content-Type": type, "Content-Length": stat.size, "Accept-Ranges": "bytes", "Cache-Control": "no-store" });
    createReadStream(file).pipe(res);
  } catch { res.writeHead(404).end("Not found"); }
}).listen(8080, "127.0.0.1", () => console.log("Editing at http://localhost:8080/?edit  (Ctrl+C to stop)"));
