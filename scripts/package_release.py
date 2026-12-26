"""Package the verified Vite build and a self-contained HTML release."""
from pathlib import Path
import argparse, hashlib, re, subprocess, zipfile
ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("--out", type=Path, required=True)
args = parser.parse_args()
out = args.out.resolve()
out.mkdir(parents=True, exist_ok=True)
dist = ROOT / "dist"
html = (dist / "index.html").read_text()
def inline(match):
    asset = dist / match.group(1)
    text = asset.read_text().replace("</script", "<\\/script")
    return '<script type="module">\n' + text + '\n</script>'
html, js_count = re.subn(r'<script type="module" crossorigin src="\./([^"]+)"></script>', inline, html)
html, css_count = re.subn(r'<link rel="stylesheet" crossorigin href="\./([^"]+)">', lambda m:"<style>\n"+(dist/m.group(1)).read_text()+"\n</style>", html)
assert js_count==css_count==1, "Unexpected build asset layout"
# Preserve attribution and the separately licensed machine-readable database
# in the standalone file itself. JSON scripts are data, not executable.
extra = []
for p in ["catalog.json", "centerlines-source.json", "venue-index.json", "ATTRIBUTION.md", "LICENSE-DATA-UPSTREAM.txt"]:
    value=(ROOT/"data/tracks"/p).read_text().replace("</script","<\\/script")
    extra.append(f'<script type="application/json" id="release-data-{p}">\n{value}\n</script>' if p.endswith(".json") else f'<script type="text/plain" id="release-data-{p}">\n{value}\n</script>')
license=(ROOT/"docs/THREE-LICENSE.txt").read_text().replace("--","—")
html=html.replace("</body>", "\n<!-- Three.js license:\n"+license+"\n-->\n"+"\n".join(extra)+"\n</body>")
single=out/"Diao-Motorsport-Simulator.html"
single.write_text(html)
files=sorted(set(subprocess.check_output(["git","ls-files","-z","--cached","--others","--exclude-standard"],cwd=ROOT).decode().split("\0"))-{""})
zip_path=out/"Diao-Motorsport-Simulator.zip"
with zipfile.ZipFile(zip_path,"w",zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for rel in files:
        f=ROOT/rel
        if f.is_file() and not f.is_symlink(): z.write(f,"Diao-Motorsport-Simulator/"+rel)
    for f in sorted(dist.rglob("*")):
        if f.is_file(): z.write(f,"Diao-Motorsport-Simulator/"+f.relative_to(ROOT).as_posix())
    z.write(single,"Diao-Motorsport-Simulator/"+single.name)
    z.write(ROOT/"docs/THREE-LICENSE.txt","Diao-Motorsport-Simulator/dist/THREE-LICENSE.txt")
    for f in sorted((ROOT/"data/tracks").iterdir()):
        if f.is_file(): z.write(f,"Diao-Motorsport-Simulator/dist/data/tracks/"+f.name)
with zipfile.ZipFile(zip_path) as z:
    assert z.testzip() is None
    print("ZIP verified:",len(z.namelist()),"entries")
for f in (single,zip_path): print(f,f.stat().st_size,hashlib.sha256(f.read_bytes()).hexdigest())
