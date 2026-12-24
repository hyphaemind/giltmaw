from pathlib import Path
root = Path(__file__).resolve().parent
page = (root/'src/cabinet.html').read_text(encoding='utf-8')
for key, name in {'CSS':'src/cabinet.css','MOTIONCSS':'src/motion.css','RELICS':'art/relics.svg','DRAGON':'art/giltmaw.svg','ENGINE':'engine.js','MOTION':'src/motion.js','UI':'src/cabinet.js'}.items():
    page = page.replace('@@'+key+'@@', (root/name).read_text(encoding='utf-8'))
assert '@@' not in page
(root/'index.html').write_bytes(page.encode('utf-8'))
