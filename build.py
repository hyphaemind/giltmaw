from pathlib import Path
import base64

root = Path(__file__).resolve().parent
page = (root/'src/cabinet.html').read_text(encoding='utf-8')
parts = {
    'CSS':'src/cabinet.css', 'MOTIONCSS':'src/motion.css', 'DRAGON':'art/jadefang.svg',
    'ENGINE':'engine.js', 'MOTION':'src/motion.js', 'EVOLUTION':'src/evolution.js',
    'EVOCSS':'src/evolution.css', 'UI':'src/cabinet.js',
    'BOOKS':'games/giltmaw/frontend/src/fixtures/books.json'
}
for key, name in parts.items():
    page = page.replace('@@'+key+'@@', (root/name).read_text(encoding='utf-8').strip())
for image in ('hall', 'wordmark', 'caldera', *'KSOCET'):
    ext = 'svg' if image in ('wordmark','caldera') else 'webp'
    mime = 'svg+xml' if ext == 'svg' else 'webp'
    data = base64.b64encode((root/'art'/f'{image}.{ext}').read_bytes()).decode()
    page = page.replace(f'@@{image.upper()}@@', f'data:image/{mime};base64,{data}')
assert '@@' not in page
(root/'index.html').write_bytes(page.encode('utf-8'))
