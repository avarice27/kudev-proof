"""Package Nitro's static assets and traced dependencies for Neon Functions."""
import os
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

output = Path('.output')
with ZipFile(output / 'neon.zip', 'w', ZIP_DEFLATED) as archive:
    archive.writestr('index.mjs', "export { default } from './server/index.mjs'\n")
    for folder in ['public', 'server']:
        # Nitro links different versions of the same dependency into .nitro.
        # Neon extracts regular files, so materialize each link in its place.
        for root, dirs, files in os.walk(output / folder, followlinks=True):
            dirs[:] = sorted(d for d in dirs if not d.endswith('-linux-x64'))
            for name in sorted(dirs + files):
                path = Path(root) / name
                if name.startswith('.env') or not path.resolve().is_relative_to(output.resolve()):
                    raise ValueError('Unexpected file in Nitro build')
                if path.is_file() and path.suffix != '.map':
                    archive.write(path, path.relative_to(output))
