// Use the existing playable desktop host with a local, save-free benchmark page.
// Keep the output directory to rerun the exact same bundle after editing the client.
import { build } from 'vite';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const bin = join(root, '../../desktop/build/SoulsDesktop/bin');
if (!existsSync(join(bin, 'launcher.exe'))) throw new Error('Build the optional desktop host first');
const outDir = process.argv[2] || mkdtempSync(join(tmpdir(), 'souls-bench-'));
if (!process.argv[2]) {
  await build({ root, configFile:false, logLevel:'error', build:{ outDir, minify:false, target:'es2022' } });
  console.error('Bundle', outDir);
}
let finish;
const result = new Promise(resolve => { finish = resolve; });
let launch;
const server = createServer((req, res) => {
  const path = req.url.split('?')[0];
  res.setHeader('Cache-Control', 'no-store');
  if (path === '/ready') { launch = performance.now()-started; res.end(); return; }
  if (path === '/result' && req.method === 'POST') {
    let data = '';
    req.on('data', c => { data += c; });
    req.on('end', () => { res.end('ok'); finish(data); });
    return;
  }
  if (path !== '/' && !/^\/assets\/[\w.-]+\.(js|wasm)$/.test(path)) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', path === '/' ? 'text/html' : path.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
  try { res.end(readFileSync(join(outDir, path === '/' ? 'index.html' : path))); }
  catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const started=performance.now();
const host = spawn(join(bin, 'launcher.exe'), [], { cwd:bin, env:{ ...process.env, SOULS_PAGE:'game', SOULS_PORT:String(server.address().port) }, windowsHide:true, stdio:'ignore' });
host.unref();
const timer = setTimeout(() => finish('{"error":"WebView2 timeout"}'), 65000);
try {
  const report = JSON.parse(await result);
  const measure = `
    $all = Get-CimInstance Win32_Process
    $ids = @(${host.pid})
    for ($i=0; $i -lt 6; $i++) {
      $ids += @($all | Where-Object { $_.ParentProcessId -in $ids -and $_.ProcessId -notin $ids } | Select-Object -ExpandProperty ProcessId)
    }
    $procs = Get-Process -Id $ids -ErrorAction SilentlyContinue
    ($procs | Measure-Object -Property PrivateMemorySize64 -Sum).Sum
    $procs | Where-Object { $_.MainWindowHandle -and $_.ProcessName -eq 'bun' } | ForEach-Object { $null=$_.CloseMainWindow() }
  `;
  const bytes=Number(execFileSync('powershell.exe',['-NoProfile','-Command',measure], {windowsHide:true}).toString().trim());
  if (report.error) throw new Error(report.error);
  console.log(JSON.stringify({launch,bytes,...report}));
} finally {
  clearTimeout(timer);
  server.close();
  server.closeAllConnections();
}
