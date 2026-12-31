param([ValidateRange(1,20)][int]$Pairs = 1)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../build/dev-win-x64/SoulsGPU-dev')).Path
$bin = Join-Path $root 'bin'
$original = $env:SOULS_COMPARE
try {
    $runs = @()
    for ($pair = 0; $pair -lt $Pairs; $pair++) {
      $order = @('NATIVE', 'WEBVIEW')
      if ($pair % 2) { [array]::Reverse($order) }
      $sample = [ordered]@{}
      foreach ($kind in $order) {
        $env:SOULS_COMPARE = if ($kind -eq 'WEBVIEW') { '1' } else { '0' }
        $out = Join-Path $root "$kind.log"
        $err = Join-Path $root "$kind-errors.log"
        $child = Start-Process -FilePath (Join-Path $bin 'launcher.exe') -WorkingDirectory $bin -WindowStyle Hidden -PassThru -RedirectStandardOutput $out -RedirectStandardError $err
        # Windows PowerShell needs a retained handle to read ExitCode after exit.
        $null = $child.Handle
        if (!$child.WaitForExit(30000)) { throw "Timeout for $kind. See $out" }
        $child.WaitForExit()
        # A native launcher can return zero even when its child threw.
        $line = Get-Content -LiteralPath $out | Where-Object { $_.StartsWith($kind + '_PASS ') }
        if (($null -ne $child.ExitCode -and $child.ExitCode -ne 0) -or !$line) { throw "$kind failed. See $out and $err" }
        $result = ($line -split ' ', 2)[1] | ConvertFrom-Json
        $shape = ($result.stages | ForEach-Object { "$($_.phase) $($_.count) $($_.triangles)" }) -join ', '
        $expected = 'initial 10686 89487, cut 5278 77701, blast 5003 77087, restored 10686 89487'
        if ($expected -ne $shape) { throw "Geometry mismatch. $expected versus $shape" }
        if ($result.physics.bodies -ne 192 -or $result.stress.chips -ne 4096 -or $result.stress.liveMs -le 0) {
            throw "Incomplete simulation on $kind"
        }
        $sample[$kind] = $result
        Write-Output $line
      }
      if ([Math]::Abs($sample.NATIVE.physics.lowest - $sample.WEBVIEW.physics.lowest) -gt 0.01) { throw "Collision mismatch" }
      $runs += $sample
      ConvertTo-Json -InputObject $runs -Depth 9 | Set-Content -Encoding UTF8 -LiteralPath (Join-Path $root 'runs.json')
    }
} finally {
    $env:SOULS_COMPARE = $original
}
