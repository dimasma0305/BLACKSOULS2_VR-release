import { GpuWindow, webgpu } from "electrobun/main";
import { nativeHost } from "./host.js";
import { runCheck } from "./check.js";

async function nativeCheck() {
  webgpu.install();
  const frame = { width: 960, height: 540 };
  const win = new GpuWindow({ title: "Native sandbox renderer test", frame });
  try {
    const { context } = webgpu.createContext(win);
    const adapter = await webgpu.navigator.requestAdapter({ compatibleSurface: context });
    const device = await adapter.requestDevice();
    const format = webgpu.navigator.getPreferredCanvasFormat();
    context.configure({ device, format, alphaMode: "opaque", size: frame });
    const result = await runCheck(device, context, format, frame.width, frame.height, nativeHost());
    context.unconfigure();
    device.destroy();
    console.log("NATIVE_PASS", JSON.stringify(result));
  } catch (error) {
    console.error("NATIVE_FAIL", error);
    process.exitCode = 1;
  } finally {
    win.close();
  }
}

if (process.env.SOULS_COMPARE === "1") {
  const { compareWebView } = await import("./reference");
  await compareWebView();
} else await nativeCheck();
