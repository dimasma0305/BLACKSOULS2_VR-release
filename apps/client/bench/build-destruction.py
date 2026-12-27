"""Rebuild both destruction modules with stable Rust and the wasm32 target."""
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[1] / 'src' / 'world'
for shared in (False, True):
    features = '+simd128' + (',+atomics,+bulk-memory' if shared else '')
    flags = ['-C', 'link-arg=--shared-memory'] if shared else []
    name = 'destruction-shared.wasm' if shared else 'destruction.wasm'
    subprocess.run([
        'rustc', 'destruction.rs', '--crate-type', 'cdylib', '--target', 'wasm32-unknown-unknown',
        '-C', 'lto=fat', '-C', 'opt-level=3', '-C', 'panic=abort', '-C', 'strip=symbols',
        '-C', 'link-arg=-zstack-size=32768', '-C', 'link-arg=--export=__heap_base',
        '-C', 'link-arg=--max-memory=16777216', '-C', 'target-feature=' + features,
        *flags, '-o', name,
    ], cwd=root, check=True)
