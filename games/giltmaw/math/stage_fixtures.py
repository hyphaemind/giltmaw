import argparse
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import zstandard
from studio_math.sdk_bridge import sdk_commit
from giltmaw.game_config import spec, rules
from giltmaw.gamestate import hunt


def encode(data):
    return (json.dumps(data, separators=(',', ':')) + '\n').encode()


def batch(span):
    rows = bytearray()
    books = bytearray()
    total = 0
    for i in span:
        book = hunt(i)
        payout = book['payoutMultiplier']
        total += payout
        rows.extend(f'{i},1,{payout}\n'.encode())
        books.extend(encode(book))
    return books, rows, total


def package(root, count, workers):
    root.mkdir(parents=True, exist_ok=False)
    mode = dict(name='base', cost=1, events='books_base.jsonl.zst', weights='lookUpTable_base_0.csv')
    spans = [range(i, min(count + 1, i + 1000)) for i in range(1, count + 1, 1000)]
    total = 0
    with ProcessPoolExecutor(max_workers=workers) as pool, (root / mode['weights']).open('wb') as csv, \
            (root / mode['events']).open('wb') as raw, zstandard.ZstdCompressor(level=5).stream_writer(raw) as out:
        for books, rows, subtotal in pool.map(batch, spans):
            out.write(books)
            csv.write(rows)
            total += subtotal
    (root / 'index.json').write_bytes(encode(dict(modes=[mode])))
    print(dict(rounds=count, total=total, rtp=total / (100 * count)))


def main():
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--check', action='store_true')
    group.add_argument('--package', type=Path)
    args = parser.parse_args()
    pin = sdk_commit()
    if pin != '141b4e89065ac4400769709a919259a923430c4d':
        raise RuntimeError(f'Unexpected SDK revision: {pin}')
    if args.package:
        package(args.package, rules['rounds'], 4)
        return
    books = [hunt(i) for i in range(1, rules['demo_rounds'] + 1)]
    target = spec.frontend_dir / 'src/fixtures/books.json'
    data = encode(dict(sdk=pin, books=books))
    if args.check:
        if target.read_bytes() != data:
            raise SystemExit('Stale demo books')
    else:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    print(f'{len(books)} demo books, {len(data)} bytes')


if __name__ == '__main__':
    main()
