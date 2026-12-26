import argparse
import json
from concurrent.futures import ProcessPoolExecutor
from fractions import Fraction
from pathlib import Path
from tempfile import TemporaryDirectory

import zstandard

from giltmaw.game_config import GAME, SDK, metadata, rules
from giltmaw.gamestate import hunt


def encode(data):
    return (json.dumps(data, separators=(',', ':')) + '\n').encode()


def batch(span):
    books = bytearray()
    rows = []
    for i in span:
        book = hunt(i)
        rows.append(book['payoutMultiplier'])
        books.extend(encode(book))
    return books, rows


def calibrate(count, winning, payout_total):
    target_hundredths = Fraction(str(rules['target_rtp'])) * rules['unit'] * rules['cost']
    winner = rules['calibration_weight']
    if not 0 < winning < count:
        raise ValueError('Calibration requires both positive and zero outcomes')
    loss = round((payout_total * winner / target_hundredths - winning * winner) / (count - winning))
    if not 0 < loss < 2**64 or winning * winner + (count - winning) * loss >= 2**64:
        raise ValueError('Calibrated weights do not fit positive uint64 values')
    return winner, loss


def package(root, count, workers):
    if root.exists() or root.is_symlink():
        raise FileExistsError(root)
    root.parent.mkdir(parents=True, exist_ok=True)
    mode = dict(name='base', cost=1, events='books_base.jsonl.zst', weights='lookUpTable_base_0.csv')
    spans = [range(i, min(count + 1, i + 1000)) for i in range(1, count + 1, 1000)]
    with TemporaryDirectory(prefix='.math-build-', dir=root.parent) as tmp:
        tmp = Path(tmp)
        stage = tmp / 'publish_files'
        stage.mkdir()
        payout_total = winning = 0
        with ProcessPoolExecutor(max_workers=workers) as pool, (tmp / 'raw.txt').open('w+', encoding='ascii', newline='\n') as spool, \
                (stage / mode['events']).open('wb') as raw, zstandard.ZstdCompressor(level=5).stream_writer(raw) as out:
            for data, payouts in pool.map(batch, spans):
                out.write(data)
                spool.writelines(f'{p}\n' for p in payouts)
                payout_total += sum(payouts)
                winning += sum(p > 0 for p in payouts)
            winner, loss = calibrate(count, winning, payout_total)
            spool.seek(0)
            with (stage / mode['weights']).open('w', encoding='ascii', newline='\n') as lut:
                lut.writelines(f'{i},{loss if payout == "0\n" else winner},{payout}'
                               for i, payout in enumerate(spool, 1))
        (stage / 'index.json').write_bytes(encode(dict(modes=[mode])))
        stage.rename(root)
    mass = winner * winning + loss * (count - winning)
    print(dict(rounds=count, winning_weight=winner, zero_weight=loss,
               raw_rtp=payout_total / (100 * count), rtp=payout_total * winner / (100 * mass)))


def stage_demo(check):
    books = [hunt(i) for i in range(1, rules['demo_rounds'] + 1)]
    fixtures = GAME / 'frontend/src/fixtures'
    payloads = {'books.json': encode(dict(sdk=SDK, books=books)), 'rules.json': encode(metadata())}
    for name, data in payloads.items():
        target = fixtures / name
        if check:
            if not target.is_file() or target.read_bytes() != data:
                raise SystemExit(f'Stale demo fixture: {name}')
        else:
            fixtures.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
    print(f'{len(books)} demo books, {len(payloads["books.json"])} book bytes; rules metadata verified')


def main():
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--check', action='store_true')
    group.add_argument('--package', type=Path)
    parser.add_argument('--rounds', type=int)
    parser.add_argument('--workers', type=int, default=3)
    args = parser.parse_args()
    if args.package:
        count = rules['rounds'] if args.rounds is None else args.rounds
        if not 2 <= count <= rules['rounds'] or not 1 <= args.workers <= 8:
            parser.error('Invalid package round or worker count')
        package(args.package, count, args.workers)
    elif args.rounds is not None:
        parser.error('--rounds requires --package')
    else:
        stage_demo(args.check)


if __name__ == '__main__':
    main()
