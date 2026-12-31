import { BrowserWindow } from "electrobun/main";
import { join, dirname } from "node:path";

// WebGPU needs a secure context. Serve only the benchmark on a temporary
// loopback port, entirely separate from the game's server and save slots.
export async function compareWebView() {
  const script = Bun.file(join(dirname(process.execPath), "../Resources/app/views/compare/index.js"));
  if (!await script.exists()) throw new Error("Missing comparison bundle");
  const report = Promise.withResolvers<{ result?: object; error?: string }>();
  const server = Bun.serve({
    hostname: "127.0.0.1", port: 0, maxRequestBodySize: 8192,
    async fetch(req) {
      const url = new URL(req.url);
      if (req.method === "POST" && url.pathname === "/report" && req.headers.get("content-type") === "application/json"
          && req.headers.get("sec-fetch-site") === "same-origin") {
        report.resolve(await req.json());
        return new Response("OK");
      }
      if (url.pathname === "/compare.js") return new Response(script, { headers: { "Content-Type": "text/javascript" } });
      if (url.pathname !== "/") return new Response(null, { status: 404 });
      return new Response('<body style="margin:0"><canvas width="960" height="540"></canvas><script type="module" src="/compare.js"></script>', {
        headers: { "Content-Type": "text/html" },
      });
    }
  });
  const url = server.url.origin;
  const win = new BrowserWindow({
    title: "WebView2 sandbox renderer test", url: url + "/", renderer: "native", sandbox: true,
    navigationRules: JSON.stringify(["^*", url + "/*"]), allowedProtocols: { views: false, appData: false },
    frame: { width: 960, height: 540 },
  });
  const timer = setTimeout(() => report.reject(new Error("WebView2 test timed out")), 20000);
  try {
    const { result, error } = await report.promise;
    if (!result || error) throw new Error(error || "Missing test results");
    console.log("WEBVIEW_PASS", JSON.stringify(result));
  } finally {
    clearTimeout(timer);
    server.stop(true);
    win.close();
  }
}
