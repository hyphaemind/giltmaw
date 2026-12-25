from pathlib import Path
import base64
root = Path(__file__).resolve().parent
page = (root/'src/cabinet.html').read_text(encoding='utf-8')
for key, name in {'CSS':'src/cabinet.css','MOTIONCSS':'src/motion.css','RELICS':'art/relics.svg','DRAGON':'art/giltmaw.svg','ENGINE':'engine.js','MOTION':'src/motion.js','EVOLUTION':'src/evolution.js','EVOCSS':'src/evolution.css','UI':'src/cabinet.js'}.items():
    page = page.replace('@@'+key+'@@', (root/name).read_text(encoding='utf-8'))
for image in ('keep', 'caldera'):
    data = base64.b64encode((root/'art'/f'{image}.svg').read_bytes()).decode()
    page = page.replace(f'@@{image.upper()}@@', 'data:image/svg+xml;base64,'+data)
books = root/'games/giltmaw/frontend/src/fixtures/books.json'
page = page.replace('@@BOOKS@@', books.read_text(encoding='utf-8').strip())
assert '@@' not in page
(root/'index.html').write_bytes(page.encode('utf-8'))