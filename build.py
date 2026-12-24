from pathlib import Path
import base64
root = Path(__file__).resolve().parent
page = (root/'src/cabinet.html').read_text(encoding='utf-8')
for key, name in {'CSS':'src/cabinet.css','RELICS':'art/relics.svg','ENGINE':'engine.js','UI':'src/cabinet.js'}.items():
    page = page.replace('@@'+key+'@@', (root/name).read_text(encoding='utf-8'))
uri = base64.b64encode((root/'art/giltmaw.svg').read_bytes()).decode()
page = page.replace('@@PORTRAIT@@', 'data:image/svg+xml;base64,'+uri)
(root/'index.html').write_bytes(page.encode('utf-8'))
