import { BrowserWindow } from "electrobun/main";

const port = Number(process.env.SOULS_PORT);
const lang = process.env.SOULS_LANG || "en";
const editor = process.env.SOULS_PAGE === "editor";
if (!Number.isInteger(port) || port < 1 || port > 65535 || !/^(en|ru|ja|ko|zh)$/.test(lang)) {
  throw new Error("Start this window from the game launcher.");
}
const origin = "http://localhost:" + port;
new BrowserWindow({
  title: editor ? "BLACK SOULS II • Map editor" : "BLACK SOULS II VR",
  frame: { width: 1280, height: 800 },
  renderer: process.platform === "linux" ? "cef" : "native",
  url: origin + (editor ? "/mapedit.html" : "/?lang=" + lang + (process.env.SOULS_RENDERER === "webgl" ? "" : "&renderer=webgpu")),
  sandbox: true,
  navigationRules: JSON.stringify(["^*", origin + "/*"]),
  allowedProtocols: { views: false, appData: false },
});
