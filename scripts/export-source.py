"""Export checked-in application source and explicit new source, never credentials or build output."""
from pathlib import Path
import subprocess
import sys
import zipfile

root = Path(__file__).resolve().parents[1]
target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('/tmp/sankofa-one-source.zip')
paths = subprocess.check_output(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=root).decode().split('\0')
excluded = {'.git', '.jj', 'node_modules', '.lovable', '.oj-cache', 'dist', 'dist-ssr', '.output', '.tanstack', '.nitro', '.wrangler', 'mem-tmp'}
with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as archive:
    for name in sorted(set(paths)):
        p = Path(name)
        if not name or any(part in excluded for part in p.parts):
            continue
        if (p.name.startswith('.env') and p.name != '.env.example') or p.name == '.dev.vars' or p.suffix in {'.pem', '.key', '.p12', '.keystore', '.jks', '.log', '.tsbuildinfo'}:
            continue
        src = root / p
        if src.is_file() and not src.is_symlink():
            archive.write(src, f'sankofa-one/{name}')
print(f'Export source créé : {target.name}')