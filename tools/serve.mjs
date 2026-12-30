// Serves the five built sites on this computer, each on its own origin.
//   node tools/serve.mjs [--origins origins.local.json] [--out sites]
// It sends the headers in each site's _headers file, as the public host does.
import { readFile, realpath } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const option = (name, fallback) => {
  const at = process.argv.indexOf(name);
  return at > 0 ? process.argv[at + 1] : fallback;
};
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".txt": "text/plain", ".hocon": "text/plain", ".woff2": "font/woff2" };

export function parseHeaders(text) {
  const rules = [];
  for (const row of text.split("\n")) {
    if (!row.trim()) continue;
    if (!/^\s/.test(row)) rules.push({ path: row.trim(), headers: {} });
    else rules.at(-1).headers[row.slice(0, row.indexOf(":")).trim()] = row.slice(row.indexOf(":") + 1).trim();
  }
  return rules;
}

export async function serveSite(folder, port, host = "127.0.0.1") {
  const root = await realpath(folder);
  const server = http.createServer(async (request, response) => {
    const reply = (status, headers, body) => {
      response.writeHead(status, { "Cache-Control": "no-store", ...headers });
      response.end(request.method === "HEAD" ? undefined : body);
    };
    try {
      if (!["GET", "HEAD"].includes(request.method)) return reply(405, {}, "Method not allowed");
      let name = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
      if (name.endsWith("/")) name += "index.html";
      const file = await realpath(path.join(root, name));
      if (!file.startsWith(root + path.sep) || name === "/_headers") return reply(404, {}, "Not found");
      const headers = {};
      for (const rule of parseHeaders(await readFile(path.join(root, "_headers"), "utf8"))) if (rule.path === "/*" || rule.path === name) Object.assign(headers, rule.headers);
      const type = TYPES[path.extname(file)] || "application/octet-stream";
      return reply(200, { "Content-Type": /text|json|javascript|svg/.test(type) ? `${type}; charset=utf-8` : type, ...headers }, await readFile(file));
    } catch {
      return reply(404, {}, "Not found");
    }
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(port, host, resolve); });
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const origins = JSON.parse(await readFile(path.resolve(ROOT, option("--origins", "origins.local.json")), "utf8"));
  const out = path.resolve(ROOT, option("--out", "sites"));
  for (const [name, origin] of Object.entries(origins)) {
    try {
      await serveSite(path.join(out, name), Number(new URL(origin).port));
      console.log(`${name.padEnd(13)} ${origin}/`);
    } catch (error) {
      console.error(`${name}: ${error.message}`);
      process.exitCode = 1;
    }
  }
}
