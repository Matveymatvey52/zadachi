#!/usr/bin/env python3
"""Собирает один файл для просмотра без GitHub: сайт + задачи внутри. python3 prosmotr.py <сайт> <данные> <куда> <esbuild>"""
import base64, json, re, subprocess, sys
from pathlib import Path
sayt, dannye, kuda, esb = map(Path, sys.argv[1:5])
js = subprocess.run([str(esb), str(sayt/'js/app.js'), '--bundle', '--format=iife', '--charset=utf8', '--minify-whitespace'], check=True, capture_output=True, text=True).stdout
css = (sayt/'css/stil.css').read_text()
css = re.sub(r'url\(\.\./(fonts/[^)]+)\)', lambda m: 'url(data:font/woff2;base64,' + base64.b64encode((sayt/m[1]).read_bytes()).decode() + ')', css)
d = {'zadachi': [json.loads(f.read_text()) for r in (dannye, dannye.parent/'zadachi-obshchie') for f in sorted((r/'zadachi').glob('*.json'))], 'spravochnik': json.loads((dannye/'spravochnik.json').read_text())}
bez = lambda s: s.replace('</', '<\\/')
Path(kuda).write_text(f'<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#1b1a18"><title>Задачи</title><style>{css}</style></head><body><div id="koren"></div><script>globalThis.PROBNYY={bez(json.dumps(d, ensure_ascii=False))}</script><script>{bez(js)}</script></body></html>')
print(kuda, Path(kuda).stat().st_size // 1024, 'КБ')
