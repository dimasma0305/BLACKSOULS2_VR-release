param([Parameter(Mandatory=$true)][string]$Game, [string]$Client='apps/client/dist', [string]$Second, [switch]$Deep, [switch]$Preview, [switch]$Water, [switch]$Visibility, [switch]$FullHD, [switch]$Foreground)
$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath 'apps/launcher/dist').Path
$env:SOULS_BENCH_GAME = (Resolve-Path -LiteralPath $Game).Path
$root = Join-Path $env:TEMP ('souls-eb-test-' + [guid]::NewGuid())
$app = Join-Path $root 'app'
if (Get-NetTCPConnection -State Listen -LocalPort 18373 -ErrorAction SilentlyContinue) { throw 'Test port 18373 in use' }
New-Item -ItemType Directory -Path $root | Out-Null
Copy-Item -LiteralPath $Client -Destination $app -Recurse
$probe='<script>'+[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'sandbox.js'))+'</script>'
if (!$Foreground) {
    # Silence the game's mixer before it starts, in addition to muting WebView2.
    # Keep the launcher's language and renderer, including on a paired run.
    $probe='<script>{const u=new URL(location.href);u.searchParams.set("mute","1");history.replaceState(history.state,"",u)}</script>'+$probe
}
$file=Join-Path $app 'index.html'
if ($Visibility) { $probe='<script>'+[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'visibility.js'))+'</script>'+$probe }
if ($Preview) { $probe='<script>window.preview=true</script>'+$probe }
if ($FullHD) { $probe='<script>window.fullHD=true</script>'+$probe }
if ($Water) { $probe='<script>window.measureWater=true</script>'+$probe }
if ($Deep) { $probe='<script>window.deepRewind=true</script>'+$probe }
$first = ''
if ($Second) {
    # Both pages use the same origin, WebView, GPU and temporary profile.
    # Vite's content-addressed assets can live alongside one another.
    Get-ChildItem -LiteralPath (Join-Path $Second 'assets') -File | ForEach-Object {
        $dest = Join-Path "$app/assets" $_.Name
        if (!(Test-Path -LiteralPath $dest)) { Copy-Item -LiteralPath $_.FullName -Destination $dest }
        elseif ((Get-FileHash -LiteralPath $dest).Hash -ne (Get-FileHash -LiteralPath $_.FullName).Hash) { throw "Asset name collision $dest" }
    }
    $next = [IO.File]::ReadAllText((Join-Path (Resolve-Path -LiteralPath $Second).Path 'index.html'))
    [IO.File]::WriteAllText("$app\second.html",$next.Replace('<head>',"<head>$probe"))
    $first = '<script>window.benchNext=true</script>'
}
[IO.File]::WriteAllText($file,[IO.File]::ReadAllText($file).Replace('<head>',"<head>$first$probe"))

Copy-Item -LiteralPath 'apps/desktop/build/SoulsDesktop' -Destination $root -Recurse
Copy-Item -LiteralPath 'apps/launcher/dist/BlacksoulsVR.exe',"$source\BlacksoulsVR.Engine.exe" -Destination $root
$identity = @{ repository='dimasma0305/BLACKSOULS2_VR-release'; schema=1; version=(Get-Content 'package.json' -Raw | ConvertFrom-Json).version }
[IO.File]::WriteAllText((Join-Path $root 'release.json'), ($identity | ConvertTo-Json))
$test=@'
using System;
using System.Reflection;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Windows.Forms;
class Runner {
  [STAThread] static int Main() {
    var dir = AppDomain.CurrentDomain.BaseDirectory;
    var game = Environment.GetEnvironmentVariable("SOULS_BENCH_GAME");
    var asm = Assembly.LoadFrom(Path.Combine(dir, "BlacksoulsVR.exe"));
    var host = asm.GetType("BlacksoulsCommunity.EngineHost");
    var create = host.GetMethod("Create", BindingFlags.NonPublic|BindingFlags.Static);
    string[] flags = {"--lang","en","--game",game,"--saves",Path.Combine(dir,"saves"),"--port","18373","--screenshot","no"};
    using (var form=(Form)create.Invoke(null,new object[]{dir,flags,false})) {
      form.StartPosition=FormStartPosition.Manual;
      form.Left=-10000;form.Show(); Application.DoEvents();
      form.Controls.Find("playPcMode",true)[0].Select();
      ((Button)form.Controls.Find("playPcMode",true)[0]).PerformClick();
      var box=(ComboBox)host.GetMethod("Field",BindingFlags.NonPublic|BindingFlags.Static).Invoke(null,new object[]{form,"browserBox"});
      ((Button)form.Controls.Find("toggleAdvanced",true)[0]).PerformClick();
      // A damaged desktop build must not open the system browser, even
      // when the probe itself is on an isolated Windows desktop.
      if (box.SelectedIndex != 0 || !string.Equals(box.Text,"Electrobun",StringComparison.OrdinalIgnoreCase)) {
        Console.Error.WriteLine("Electrobun unavailable for the benchmark");
        form.Close();
        return 2;
      }
      Console.WriteLine("Selection "+box.SelectedIndex+" "+box.Text+" "+box.Items[0]);
      ((Button)form.Controls.Find("launchGameButton",true)[0]).PerformClick();
      for(int i=0;i<1200;i++) {
        Thread.Sleep(100);Application.DoEvents();
        if(File.Exists(Path.Combine(dir,@"saves\settings.json")) && File.ReadAllText(Path.Combine(dir,@"saves\settings.json")).Contains("agent")) break;
      }
      foreach (var p in Process.GetProcessesByName("bun")) {
        try { if(p.MainModule.FileName==Path.Combine(dir,@"SoulsDesktop\bin\bun.exe")) {
            Console.WriteLine(p.MainWindowTitle);p.CloseMainWindow();p.WaitForExit(3000);
        } } catch {}
      }
      form.Close();
    }
    return 0;
  }
}
'@
[IO.File]::WriteAllText("$root\probe.cs",$test)
Write-Verbose $root
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /r:System.Windows.Forms.dll /r:System.Drawing.dll "/out:$root\probe.exe" "$root\probe.cs"
if($LASTEXITCODE -ne 0) { throw 'build' }
if ($Foreground) {
    & "$root\probe.exe"
} else {
    & "$PSScriptRoot\quiet-probe.ps1" -ProbeDirectory $root
}
$report = Get-Content -LiteralPath "$root\saves\settings.json" -Raw
$report
if ((($report | ConvertFrom-Json).rewind -or ($Preview -and ($report | ConvertFrom-Json).picture)) -and $root.StartsWith([IO.Path]::GetFullPath($env:TEMP),[StringComparison]::OrdinalIgnoreCase) -and
    (Split-Path -Leaf $root) -match '^souls-eb-test-[0-9a-f-]{36}$') {
    # WebView2 may still be closing its temporary profile after the host exits.
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        try {
            Remove-Item -LiteralPath $root -Recurse -Force
            break
        } catch {
            if ($attempt -eq 19) { throw }
            Start-Sleep -Milliseconds 500
        }
    }
}
