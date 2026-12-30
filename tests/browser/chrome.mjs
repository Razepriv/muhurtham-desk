// A small headless Chrome for the tests. It uses the DevTools protocol and Node's own
// WebSocket, so the project needs no packages. Chrome can reach only this computer.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const PLACES = [process.env.CHROME_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"];

export async function openChrome() {
  const file = PLACES.find((place) => place && existsSync(place));
  if (!file) throw new Error("Chrome was not found. Set CHROME_PATH.");
  const profile = await mkdtemp(path.join(tmpdir(), "muhurtham-chrome-"));
  const child = spawn(file, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--disable-background-networking", "--disable-component-update", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const address = await new Promise((resolve, reject) => {
    let said = "";
    child.stderr.on("data", (part) => { said += part; const found = /ws:\/\/\S+/.exec(said); if (found) resolve(found[0]); });
    child.once("exit", () => reject(new Error(`Chrome stopped. ${said.slice(0, 400)}`)));
    setTimeout(() => reject(new Error("Chrome did not start in 20 seconds.")), 20000).unref();
  });
  const socket = new WebSocket(address);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = () => reject(new Error("No connection to Chrome.")); });
  let next = 0;
  const waiting = new Map();
  const listeners = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const { resolve, reject } = waiting.get(message.id);
      waiting.delete(message.id);
      if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
    } else for (const listener of listeners) listener(message);
  };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    next += 1;
    waiting.set(next, { resolve, reject });
    socket.send(JSON.stringify({ id: next, method, params, ...(sessionId ? { sessionId } : {}) }));
  });

  return {
    /** Open a page. onModel(body) answers each AI request, so no AI service is ever called. */
    async page(url, { onModel, width = 1280, height = 900 } = {}) {
      const { targetId } = await send("Target.createTarget", { url: "about:blank" });
      const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
      const problems = [];
      const call = (method, params) => send(method, params, sessionId);
      const cors = [{ name: "Access-Control-Allow-Origin", value: "*" }, { name: "Access-Control-Allow-Headers", value: "*" }, { name: "Access-Control-Allow-Methods", value: "*" }];
      listeners.push(async (message) => {
        if (message.sessionId !== sessionId) return;
        if (message.method === "Runtime.exceptionThrown") problems.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
        if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") problems.push(message.params.args.map((arg) => arg.value ?? arg.description).join(" "));
        if (message.method !== "Fetch.requestPaused") return;
        const { requestId, request } = message.params;
        let type = "application/json"; let body = "{}"; let status = 200;
        if (request.method === "POST" && request.url.endsWith("/chat/completions")) {
          try {
            const answer = await onModel(JSON.parse(request.postData));
            const base = { id: "test", object: "chat.completion.chunk", created: 1, model: "test" };
            const delta = answer.calls ? { role: "assistant", tool_calls: answer.calls.map(([name, args], index) => ({ index, id: `call_${requestId}_${index}`, type: "function", function: { name, arguments: JSON.stringify(args) } })) } : { role: "assistant", content: answer.text };
            type = "text/event-stream";
            body = [{ ...base, choices: [{ index: 0, delta, finish_reason: null }] }, { ...base, choices: [{ index: 0, delta: {}, finish_reason: answer.calls ? "tool_calls" : "stop" }] }, { ...base, choices: [], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }].map((part) => `data: ${JSON.stringify(part)}\n\n`).join("") + "data: [DONE]\n\n";
          } catch (error) { status = 500; problems.push(`Model script: ${error.message}`); }
        } else if (request.method === "GET") body = '{"data":[]}';
        await call("Fetch.fulfillRequest", { requestId, responseCode: status, responseHeaders: [...cors, { name: "Content-Type", value: type }], body: Buffer.from(body).toString("base64") }).catch(() => {});
      });
      await call("Runtime.enable");
      await call("Page.enable");
      await call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
      if (onModel) await call("Fetch.enable", { patterns: [{ urlPattern: "https://*" }] });
      await call("Page.navigate", { url });
      const run = async (expression) => {
        const { result, exceptionDetails } = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: true });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
        return result.value;
      };
      const until = async (expression, what, seconds = 15) => {
        const end = Date.now() + seconds * 1000;
        while (Date.now() < end) {
          const value = await run(expression).catch(() => null);
          if (value) return value;
          await new Promise((resolve) => { setTimeout(resolve, 80); });
        }
        throw new Error(`Waited ${seconds} seconds for ${what}. ${problems.join(" ")}\nPage: ${await run("document.querySelector('#agent-app')?.innerText.slice(0, 1500)").catch(() => "")}`);
      };
      return { run, until, problems };
    },
    async close() {
      const gone = new Promise((resolve) => { child.once("exit", resolve); });
      await send("Browser.close").catch(() => child.kill());
      await gone;
      await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
}
