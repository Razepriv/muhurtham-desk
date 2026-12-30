// Builds the five sites into sites/<name>/, each a plain static folder.
//   node tools/build.mjs [--origins origins.local.json] [--out sites]
import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FILE_NAME, readTerms } from "../src/checker/vendor-terms.js";
import { sayTerms } from "./load-answer.mjs";
import { parseHeaders } from "./serve.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const KIT = path.join(ROOT, "third_party/agentify-website");
const VENDORS = ["hall", "caterer", "decorator", "photographer"];
const option = (name, fallback) => {
  const at = process.argv.indexOf(name);
  return at > 0 ? process.argv[at + 1] : fallback;
};
const ORIGINS = JSON.parse(await readFile(path.resolve(ROOT, option("--origins", "origins.local.json")), "utf8"));
const OUT = path.resolve(ROOT, option("--out", "sites"));

for (const name of ["family", ...VENDORS]) {
  if (!ORIGINS[name] || new URL(ORIGINS[name]).origin !== ORIGINS[name]) throw new Error(`The origins file needs an origin for "${name}", such as https://name.example, with no path.`);
}
if (new Set(Object.values(ORIGINS)).size !== Object.keys(ORIGINS).length) throw new Error("Each site needs its own origin.");

const read = (...parts) => readFile(path.join(ROOT, ...parts), "utf8");
const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (sign) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[sign]);
function fill(template, values, encode = (text) => text) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!Object.hasOwn(values, key)) throw new Error(`No value for {{${key}}}.`);
    const value = values[key];
    return value && typeof value === "object" && "raw" in value ? value.raw : encode(value);
  });
}
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

function manifest({ brand, network, front, description, samples, primary, peers, agentTools }) {
  return {
    brand,
    networks: [{ name: network, front_man: front, hocon: `./${network}.network.json`, description, tags: ["agentified-website", "wedding"], sample_queries: samples }],
    llm_router: { base_url: "https://api.otari.ai/api/v1", mock: false, byok_router: "https://api.otari.ai/api/v1" },
    allowed_peers: peers,
    peer_policy: { mode: "closed", deny_origins: [], note: peers.length ? "Calls only the vendor sites in allowed_peers, after the visitor agrees." : "Local agents and page-local actions only." },
    agent_mcp: { protocol: "nsdeploy-agent-mcp/v1", network, front_man: front, available: false, reason: "This is a static bundle; a public MCP facade requires an application host." },
    theme: { primary },
    linking: { protocol: "nsdeploy-link/v1", exports: [{ network, front_man: front, aliases: [network, front], url: network }], imports: [], link_updates: { mode: "browser-local" } },
    deployment: { mode: "static", self_contained_runtime: true, browser_mock: false, direct_byok: true, direct_mcp_requires_cors: true, public_mcp_facade: false },
    actions: { version: 1, module: "./site-actions.js", bridge: "./bridge/action-bridge.html", agentTools },
  };
}

// The headers a static host must send. Netlify and Cloudflare Pages read this file, and so
// does tools/serve.mjs, so a local check sees the same headers as the public site.
function headers(network, connect) {
  const open = ["agent-manifest.json", `${network}.network.json`, "links.json", "agent-mcp.json", ".well-known/nsdeploy.json", ".well-known/nsdeploy-agent.json", FILE_NAME];
  return `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
${open.map((file) => `/${file}\n  Access-Control-Allow-Origin: *`).join("\n")}
/runtime/sandbox-worker.js
  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'
`;
}

async function common(out, { fonts, network, files, config, greeting }) {
  await rm(out, { recursive: true, force: true });
  await mkdir(path.join(out, "bridge"), { recursive: true });
  await mkdir(path.join(out, "fonts"));
  await cp(path.join(KIT, "runtime"), path.join(out, "runtime"), { recursive: true });
  await cp(path.join(ROOT, "src/checker"), path.join(out, "checker"), { recursive: true });
  await cp(path.join(ROOT, "src/shared/site.js"), path.join(out, "site.js"));
  for (const font of fonts) await cp(path.join(ROOT, "src/fonts", font), path.join(out, "fonts", font));
  await cp(path.join(ROOT, "src/fonts/OFL.txt"), path.join(out, "fonts/OFL.txt"));
  await writeFile(path.join(out, "assistant-words.js"), `// The first chat message.\nexport const GREETING = ${JSON.stringify(greeting)};\n`);
  await writeFile(path.join(out, "agent-manifest.json"), json(manifest(config)));
  await writeFile(path.join(out, "links.json"), json({ version: 1, networks: { [network]: {} } }));
  await writeFile(path.join(out, "_headers"), headers(network));
  // Vercel reads the same headers from its own file.
  await writeFile(path.join(out, "vercel.json"), json({ headers: parseHeaders(headers(network)).map((rule) => ({ source: rule.path === "/*" ? "/(.*)" : rule.path, headers: Object.entries(rule.headers).map(([key, value]) => ({ key, value })) })) }));
  for (const [name, text] of Object.entries(files)) await writeFile(path.join(out, name), text);
  // The kit's builder checks the network and writes the network file, bridge and discovery files.
  const log = execFileSync(process.execPath, [path.join(KIT, "scripts/build_network.mjs"), path.join(out, `${network}.hocon`), "--manifest", path.join(out, "agent-manifest.json")], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  console.log(log.trim().split("\n").map((text) => `  ${text}`).join("\n"));
}

// Photographs, where a site has them.
const copyArt = (from, out) => cp(path.join(ROOT, from, "art"), path.join(out, "art"), { recursive: true }).catch((error) => { if (error.code !== "ENOENT") throw error; });
// Each vendor has its own page, style and scene.
const own = (id, name) => read("src/vendors", id, name);

const fontsIn = (css) => [...new Set([...css.matchAll(/url\(fonts\/([\w.-]+)\)/g)].map((match) => match[1]))];

const directory = [];
for (const id of VENDORS) {
  const site = (await import(`../src/vendors/${id}/site.mjs`)).default;
  const checked = readTerms({ ...JSON.parse(await read("src/vendors", id, FILE_NAME)), page: `${ORIGINS[id]}/` });
  if (!checked.ok) throw new Error(`${id}: ${checked.problems.join(" ")}`);
  const { knowsDates, ...terms } = checked.terms;
  directory.push({ id, name: terms.name, trade: terms.trade, page: terms.page, network: `${ORIGINS[id]}/${site.network}`, terms: `${ORIGINS[id]}/${FILE_NAME}` });
  console.log(`${terms.name} -> ${path.relative(ROOT, path.join(OUT, id))}`);
  const css = `${await read("src/vendors", id, "theme.css")}:root{--chat:${site.colors.primary}}\n${await own(id, "vendor.css")}${await read("src/shared/assistant.css")}`;
  const values = {
    ...site, id, name: terms.name, ground: site.colors.ground, family: ORIGINS.family,
    scene: { raw: site.scene(terms) },
    terms: { raw: sayTerms(terms).map(({ label, text }) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(text)}</dd></div>`).join("") },
  };
  const out = path.join(OUT, id);
  await common(out, {
    network: site.network, greeting: site.greeting, fonts: fontsIn(css),
    config: { brand: terms.name, network: site.network, front: site.front, description: site.description, samples: site.samples, primary: site.colors.primary, peers: [], agentTools: ["check_day", "read_terms"] },
    files: {
      "index.html": fill(await own(id, "index.html"), values, escapeHtml),
      "styles.css": css,
      "app.js": await read("src/vendor/app.js"), "scene.js": await own(id, "scene.js"), "answer.js": await read("src/vendor/answer.js"),
      "site-actions.js": await read("src/vendor/site-actions.js"), "bridge/bridge-actions.js": await read("src/vendor/bridge-actions.js"),
      "terms.js": `// The same terms as ${FILE_NAME}. Both are written by tools/build.mjs.\nexport const TERMS = ${JSON.stringify(terms, null, 2)};\n`,
      [FILE_NAME]: json(terms),
      "favicon.svg": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${site.colors.ground}"/><circle cx="16" cy="16" r="9" fill="${site.colors.primary}"/></svg>\n`,
      [`${site.network}.hocon`]: fill(await read("src/vendor/network.hocon"), { ...site, id, name: terms.name, samples: JSON.stringify(site.samples) }),
    },
  });
}

for (const id of VENDORS) await copyArt(`src/vendors/${id}`, path.join(OUT, id));

let hasFamily = true;
try { await readdir(path.join(ROOT, "src/family/js")); } catch { hasFamily = false; }
if (hasFamily) {
  const { default: site } = await import("../src/family/site.mjs");
  console.log(`Muhurtham Desk -> ${path.relative(ROOT, path.join(OUT, "family"))}`);
  const css = `${await read("src/family/styles.css")}${await read("src/shared/assistant.css")}`;
  const values = { ...site, ...Object.fromEntries(directory.flatMap((vendor) => [[`${vendor.id}Url`, vendor.network], [`${vendor.id}Page`, vendor.page], [`${vendor.id}Tool`, vendor.network.split("/").at(-1)], [`${vendor.id}Name`, vendor.name]])) };
  const out = path.join(OUT, "family");
  await common(out, {
    network: site.network, greeting: site.greeting, fonts: fontsIn(css),
    config: { brand: "Muhurtham Desk", network: site.network, front: site.front, description: site.description, samples: site.samples, primary: site.primary, peers: VENDORS.map((id) => ORIGINS[id]), agentTools: site.agentTools },
    files: {
      "index.html": fill(await read("src/family/index.html"), values, escapeHtml), "styles.css": css,
      "site-actions.js": await read("src/family/site-actions.js"), "bridge/bridge-actions.js": await read("src/family/bridge-actions.js"),
      "favicon.svg": await read("src/family/favicon.svg"),
      [`${site.network}.hocon`]: fill(await read("src/family/network.hocon"), { ...values, samples: JSON.stringify(site.samples) }),
    },
  });
  await copyArt("src/family", out);
  await cp(path.join(ROOT, "src/family/js"), path.join(out, "js"), { recursive: true });
  await writeFile(path.join(out, "js/directory.js"), `// The demo vendors' addresses, written by tools/build.mjs.\nexport const DIRECTORY = ${JSON.stringify(directory, null, 2)};\n`);
}
