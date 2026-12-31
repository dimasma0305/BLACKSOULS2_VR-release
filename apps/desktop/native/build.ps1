$ErrorActionPreference = 'Stop'
$toolchain = @()
if ((rustup toolchain list) -match '^1[.]98[.]1-x86_64-pc-windows-gnu') {
    $toolchain = @('+1.98.1-x86_64-pc-windows-gnu')
}
& cargo @toolchain build --release --locked --manifest-path "$PSScriptRoot/engine/Cargo.toml"
if ($LASTEXITCODE) { throw 'Native physics build failed' }
$env:SOULS_NATIVE_TEST = '1'
& "$PSScriptRoot/../node_modules/.bin/electrobun.cmd" build --env=dev --arch=x64
if ($LASTEXITCODE) { throw 'Native renderer build failed' }
Copy-Item -LiteralPath "$PSScriptRoot/engine/target/release/souls_physics.dll" -Destination "$PSScriptRoot/../build/dev-win-x64/SoulsGPU-dev/bin/souls_physics.dll" -Force
