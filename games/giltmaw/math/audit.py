import json
import re
from collections import Counter
from statistics import mean, pstdev
from giltmaw.game_config import spec
from giltmaw.gamestate import hunt


def check(book, counts):
    armor, supply, free, total = 3, 8, 0, 0
    events = iter(book['events'])
    assert next(events)['type'] == 'huntStart'
    while free or (supply and armor):
        reveal = next(events)
        assert reveal['type'] == 'reveal' and reveal['usedFree'] == bool(free)
        board = reveal['board']
        assert len(board) == 4 and all(re.fullmatch('[CSKETO]{5}', row) for row in board)
        hits = []
        for row, strip in enumerate(board):
            n = len(re.match(r'^(.)\1*', strip)[0])
            if n >= 3:
                hits.append(dict(row=row, n=n, symbol=strip[0]))
        symbols = [h['symbol'] for h in hits]
        cells = ''.join(board)
        cols = {i % 5 for i, ch in enumerate(cells) if ch == 'C'} if 'T' in symbols else set()
        line = sum({3: 6, 4: 12, 5: 24}[h['n']] for h in hits)
        line *= (2 if free else 1) * (2 if 'O' in symbols else 1)
        breath = 8 + 4 * cells.count('C') if cells.count('E') >= 3 else 0
        damage = min(armor, symbols.count('S'))
        vault = 12 if not armor and free else 0
        score = line + breath + vault + 12 * ('K' in symbols) + 4 * len(cols)
        total += score
        supply -= not free
        free = free - 1 if free else damage
        armor -= damage
        expected = {'bladeStrike':damage, 'dragonfire':breath, 'chest':'K' in symbols,
                    'orb':'O' in symbols, 'ignite':cols, 'vaultEnter':damage and not armor, 'vaultGift':vault}
        cues = []
        for event in events:
            if event['type'] == 'settle':
                break
            cues.append(event['type'])
            if event['type'] == 'ignite':
                assert event['columns'] == sorted(cols)
        assert cues == [k for k, value in expected.items() if value]
        assert event['hits'] == hits and event['total'] == score
        assert event['next'] == dict(armor=armor, supply=supply, free=free, marks=total,
                                     done=not (free or (supply and armor)))
        counts.update(cues)
        counts['spins'] += 1
        counts['scoring'] += score > 0
    ending = next(events)
    assert ending['type'] == 'huntEnd' and ending['victory'] == (armor == 0)
    assert ending['marks'] == total and next(events, None) is None
    return total


def audit(books):
    counts = Counter()
    scores = [check(book, counts) for book in books]
    print(dict(hunts=len(scores), mean=round(mean(scores), 3), std=round(pstdev(scores), 3),
               maximum_observed=max(scores), at_maximum=scores.count(max(scores)), **counts))


if __name__ == '__main__':
    audit(json.loads((spec.frontend_dir/'src/fixtures/books.json').read_bytes())['books'])
    audit(hunt(seed) for seed in range(10000))
