"""Rebuild the browser shader translator and its distribution notices."""
import json
from pathlib import Path
import shutil
import subprocess

here = Path(__file__).resolve().parent
target = "wasm32-unknown-unknown"
subprocess.run(["cargo", "build", "--locked", "--release", "--target", target], cwd=here, check=True)
metadata = json.loads(subprocess.check_output(
    ["cargo", "metadata", "--locked", "--format-version", "1", "--filter-platform", target], cwd=here))
notices = {}
for package in metadata["packages"]:
    if not package["source"]:
        continue
    folder = Path(package["manifest_path"]).parent
    files = sorted(folder.glob("LICENSE*"))
    assert files, folder
    for file in files:
        text = "\n".join(line.rstrip() for line in file.read_text(encoding="utf8").strip().splitlines())
        notices.setdefault(text, []).append(f"{package['name']} {package['version']} ({package['license']})")
report = "\n\n".join("\n".join(group) + "\n\n" + text for text, group in notices.items())
(here.parent / "licenses/shader-compiler.txt").write_text(report + "\n", encoding="utf8", newline="\n")
shutil.copyfile(here / f"target/{target}/release/souls_shaders.wasm", here.parent / "src/core/shaders.wasm")
