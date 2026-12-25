import json
import sys
from studio_math.sdk_bridge import sdk_commit
from giltmaw.game_config import spec, rules
from giltmaw.gamestate import hunt


def export():
    pin = sdk_commit()
    if pin != '141b4e89065ac4400769709a919259a923430c4d':
        raise RuntimeError(f'Unexpected SDK revision: {pin}')
    books = [hunt(0, showcase=True), *(hunt(rules['seed'] + i) for i in range(rules['hunts']))]
    target = spec.frontend_dir / 'src/fixtures/books.json'
    data = json.dumps(dict(sdk=pin, books=books), separators=(',', ':')) + '\n'
    if '--check' in sys.argv:
        if target.read_bytes() != data.encode():
            raise SystemExit('Stale hunt books')
    else:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data.encode())
    print(f'{len(books)} SDK books, {sum(len(b["events"]) for b in books)} events, {len(data)} bytes')


if __name__ == '__main__':
    export()
