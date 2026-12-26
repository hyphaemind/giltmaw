from pathlib import Path
import base64
import gzip
import json
from hashlib import sha256

root = Path(__file__).resolve().parent
fixtures = root/'games/giltmaw/frontend/src/fixtures'
version = json.loads((root/'package.json').read_bytes())['version']
report = json.loads((root/f'docs/math-{version}.json').read_bytes())
deck = json.loads((fixtures/'books.json').read_bytes())
books = deck['books']
full = report['artifact']


def compact(data):
    return json.dumps(data, separators=(',', ':'))


digest = sha256(''.join(compact(b)+'\n' for b in books).encode()).hexdigest()
if digest != full['demo_prefix_sha256'] or deck['sdk'] != report['sdk_commit']:
    raise ValueError('Recorded rounds and verification report disagree')


def text(name):
    return (root/name).read_text(encoding='utf-8').strip()


def render(demo):
    stats = full['demo'] if demo else full
    rules = json.loads((fixtures/'rules.json').read_bytes())
    rules['vault'] = [n for n in rules['vault'] if stats['feature']['vault_prize_rows'][str(n)]]
    config = dict(demo=demo, rules=rules, rtp=round(stats['rtp']*100, 5), max=stats['max']['multiplier'])
    entries = ''
    if demo:
        config['weights'] = stats['weights']
        compressed = bytearray(gzip.compress(compact(books).encode(), compresslevel=9, mtime=0))
        compressed[9] = 255
        entries = '<script id="records" type="application/octet-stream">'+base64.b64encode(compressed).decode()+'</script>'
    parts = dict(CSS=text('src/cabinet.css'), MOTIONCSS=text('src/motion.css'), DRAGON=text('art/jadefang.svg'),
                 ENGINE=text('engine.js'), MOTION=text('src/drawing.js')+'\n'+text('src/motion.js'),
                 EVOLUTION=text('src/evolution.js'), EVOCSS=text('src/evolution.css'), UI=text('src/cabinet.js'),
                 HUDCSS=text('src/hud.css'), AUDIO=text('src/sound.js'), HELP=text('src/guide.js'),
                 RECORDS=entries, CONFIG=compact(config),
                 CLIENT=text('src/demo.js')+'\nconst RoundSource=JadeDemo;' if demo else text('src/rgs.js')+'\nconst RoundSource=JadeRgs;')
    page = text('src/cabinet.html')
    for key, value in parts.items():
        page = page.replace('@@'+key+'@@', value)
    for image in ('hall', 'wordmark', 'caldera', *'KSOCET'):
        ext = 'svg' if image in ('wordmark','caldera') else 'webp'
        mime = 'svg+xml' if ext == 'svg' else 'webp'
        data = base64.b64encode((root/'art'/f'{image}.{ext}').read_bytes()).decode()
        page = page.replace(f'@@{image.upper()}@@', f'data:image/{mime};base64,{data}')
    if '@@' in page or ('JadeRgs' in page) == demo or ('JadeDemo' in page) != demo:
        raise ValueError('Incomplete or mixed build')
    path = root/'index.html' if demo else root/'dist/engine/index.html'
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(page.encode('utf-8'))
    print(path.relative_to(root), path.stat().st_size, config['rtp'], config['max'])


render(True)
render(False)
