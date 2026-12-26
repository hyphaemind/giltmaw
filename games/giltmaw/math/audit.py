import argparse
import csv
import hashlib
import json
import io
import math
from bisect import bisect_right
from collections import Counter
from fractions import Fraction
from itertools import accumulate, zip_longest
from pathlib import Path
from random import Random

import yaml
import zstandard

GAME = Path(__file__).resolve().parents[1]
CONFIG = yaml.safe_load((GAME / 'game.yaml').read_text(encoding='utf-8'))
RULES = CONFIG['math']
PAYS = {s['id']: s['pays'] for s in CONFIG['symbols']}
DRAW = {mode: (tuple(weights), tuple(accumulate(weights.values()))) for mode, weights in RULES['weights'].items()}
VAULT = tuple((tier['marks'], tier['weight']) for tier in RULES['vault'])
COST = RULES['unit'] * RULES['cost']
MODE = {'name': 'base', 'cost': 1, 'events': 'books_base.jsonl.zst', 'weights': 'lookUpTable_base_0.csv'}
MISSING = object()


def exact(actual, expected):
    if type(actual) is not type(expected):
        return False
    if isinstance(expected, dict):
        return actual.keys() == expected.keys() and all(exact(actual[k], v) for k, v in expected.items())
    if isinstance(expected, list):
        return len(actual) == len(expected) and all(exact(x, y) for x, y in zip(actual, expected))
    return actual == expected


def evaluate(board, factor):
    hits = []
    flat = ''.join(board)
    for row, cells in enumerate(board):
        if cells[:3] != cells[0] * 3:
            continue
        n = 5 if cells == cells[0] * 5 else 4 if cells[3] == cells[0] else 3
        hits.append({'row': row, 'n': n, 'symbol': cells[0]})
    kinds = {h['symbol'] for h in hits}
    powers, breath = RULES['powers'], RULES['breath']
    gems, crowns = flat.count('E'), flat.count('C')
    fire = gems >= breath['threshold']
    bonus = breath['base'] + breath['per_crown'] * crowns if fire else 0
    chest = powers['chest'] if 'K' in kinds else 0
    orb = powers['orb'] if 'O' in kinds else 1
    columns = [i for i in range(5) if any(row[i] == 'C' for row in board)] if 'T' in kinds else []
    for hit in hits:
        hit['win'] = PAYS[hit['symbol']][hit['n']] * factor * orb
    return dict(hits=hits, line=sum(hit['win'] for hit in hits), lineMultiplier=factor, fire=fire, bonus=bonus,
                gems=gems, crowns=crowns, chest=chest, orb=orb, columns=columns,
                ignite=powers['ignite_column'] * len(columns))


def replay(book):
    keys = {'id', 'criteria', 'payoutMultiplier', 'baseGameWins', 'freeGameWins', 'events'}
    if type(book) is not dict or book.keys() != keys or book['criteria'] != 'base':
        raise ValueError('invalid book structure')
    book_id, payout, events = book['id'], book['payoutMultiplier'], book['events']
    if type(book_id) is not int or book_id <= 0:
        raise ValueError('book id must be a positive integer')
    if type(payout) is not int or payout < 0 or payout % 10:
        raise ValueError('invalid payoutMultiplier')
    if type(events) is not list:
        raise ValueError('book events must be a list')
    random = Random(RULES['seed'] + book_id)
    pos = 0
    cues = Counter()

    def expect(kind, **fields):
        nonlocal pos
        if pos >= len(events) or not exact(events[pos], {'index': pos, 'type': kind, **fields}):
            raise ValueError(f'event mismatch at book {book_id} index {pos}: {kind}')
        pos += 1

    def cue(kind, **fields):
        expect(kind, **fields)
        cues[kind] += 1

    armor, pending, marks = RULES['armor'], 0, 0
    expect('huntStart', state=dict(armor=armor, free=pending, marks=marks, done=False))
    base = turns = free_blank = free_turns = vault_prize = 0
    while True:
        free = pending > 0
        symbols, bounds = DRAW['free' if free else 'base']
        board = [''.join(symbols[bisect_right(bounds, random.randrange(bounds[-1]))] for _ in range(5))
                 for _ in range(4)]
        prize = 0
        if armor == 0 and pending == 1:
            roll = random.randrange(sum(weight for _, weight in VAULT))
            cursor = roll
            for prize, weight in VAULT:
                cursor -= weight
                if cursor < 0:
                    break
            vault_prize = prize
            expect('reveal', board=board, usedFree=free, vaultRoll=roll)
        else:
            expect('reveal', board=board, usedFree=free)
        factor = RULES['multipliers'][-armor - 1]
        score = evaluate(board, factor)
        damage = int(armor > 0 and any(h['symbol'] == 'S' for h in score['hits']))
        armor -= damage
        broke_last = bool(damage and armor == 0)
        award = (RULES['hunt_spins'] if damage and not free else 0) + int(broke_last)
        pending += award - int(free)
        total = score['line'] + score['bonus'] + score['ignite'] + score['chest'] + prize
        marks += total
        if free:
            free_turns += 1
            free_blank += total == 0
        else:
            base = total
        turns += 1
        if damage:
            cue('bladeStrike', damage=damage, freeAward=award)
        if score['fire']:
            cue('dragonfire', crowns=score['crowns'], bonus=score['bonus'])
        if score['chest']:
            cue('chest', marks=score['chest'])
        if score['orb'] > 1:
            cue('orb', factor=score['orb'])
        if score['columns']:
            cue('ignite', columns=score['columns'], marks=score['ignite'])
        if broke_last:
            cue('vaultEnter', free=pending)
        if prize:
            cue('vaultGift', marks=prize)
        expect('settle', **score, damage=damage, freeAward=award, vault=prize, total=total, usedFree=free,
               next=dict(armor=armor, free=pending, marks=marks, done=not pending))
        if pending == 0:
            break
    expect('huntEnd', marks=marks, victory=armor == 0)
    if pos != len(events) or payout != marks:
        raise ValueError('trailing events or payoutMultiplier mismatch')
    for field, value in [('baseGameWins', base), ('freeGameWins', marks - base)]:
        if type(book[field]) is not float or book[field] != value / RULES['unit']:
            raise ValueError(f'{field} mismatch')
    return (base, turns, free_turns, free_blank, vault_prize, cues)


def check(book):
    replay(book)


def hash_file(path):
    with path.open('rb') as file:
        return hashlib.file_digest(file, 'sha256').hexdigest()


def int_field(raw):
    if not raw.isascii() or not raw.isdigit() or int(raw) >= 2**64:
        raise ValueError(f'invalid CSV uint64: {raw!r}')
    return int(raw)


def csv_rows(path):
    with path.open('r', encoding='ascii', newline='') as file:
        for row in csv.reader(file, quoting=csv.QUOTE_NONE):
            if len(row) != 3:
                raise ValueError('CSV row must have 3 columns')
            yield tuple(map(int_field, row))


def unique_keys(pairs):
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError('duplicate JSON key')
    return obj


def books_zst(path):
    with zstandard.open(path, 'rb') as raw, io.BufferedReader(raw) as file:
        for line in file:
            if not line.strip() or len(line) > 1024**2:
                raise ValueError('blank or oversized book')
            yield json.loads(line, object_pairs_hook=unique_keys), len(line)


def median(dist):
    size = sum(dist.values())
    lo, hi = (size + 1) // 2, (size + 2) // 2
    last, cum = None, 0
    for payout, frequency in sorted(dist.items()):
        cum += frequency
        if cum >= lo:
            last = payout if last is None else last
        if cum >= hi:
            return (last + payout) / 200
    return None


class Summary:
    def __init__(self):
        self.count = Counter()
        self.cues = Counter()
        self.dist = Counter()
        self.raw = Counter()
        self.feature = Counter()
        self.hunts = Counter()
        self.vault = Counter()
        self.jackpot_ids = []
        self.max_ids = []
        self.maximum = -1

    def add(self, book, weight, info):
        base, turns, free_turns, free_blank, prize, cues = info
        payout, number = book['payoutMultiplier'], book['id']
        c = self.count
        c['rounds'] += 1
        c['events'] += len(book['events'])
        c['spins'] += turns
        c['base'] += weight * base
        self.cues.update(cues)
        self.raw[payout] += 1
        self.dist[payout] += weight
        if free_turns:
            c['hunt_rows'] += 1
            c['hunt_mass'] += weight
            c['free_spins'] += free_turns
            c['blank_free_spins'] += free_blank
            self.feature[payout - base] += weight
            self.hunts[payout] += weight
        if prize:
            self.vault[prize] += 1
            c['vault_mass'] += weight
        if prize == VAULT[-1][0]:
            self.jackpot_ids.append(number)
        if payout > self.maximum:
            self.maximum, self.max_ids = payout, [number]
        elif payout == self.maximum:
            self.max_ids.append(number)

    def report(self):
        c = self.count
        size = sum(self.dist.values())
        win = sum(p * w for p, w in self.dist.items())
        square = sum(p * p * w for p, w in self.dist.items())
        raw_sum = sum(p * w for p, w in self.raw.items())
        raw_square = sum(p * p * w for p, w in self.raw.items())
        raw_mean = raw_sum / c['rounds'] / COST
        raw_std = math.sqrt(raw_square / c['rounds'] - (raw_sum / c['rounds'])**2) / COST
        weighted_std = math.sqrt(square / size - (win / size)**2) / COST
        gt_cost = sum(w for p, w in self.dist.items() if p > COST)
        jackpot_payout = VAULT[-1][0]
        return {
            'counts': dict(hunts=c['rounds'], total_weight=size, events=c['events'], spins=c['spins'],
                           gt_zero=size - self.dist[0], gt_cost=gt_cost, hunt_triggers=c['hunt_rows'],
                           vault_entries=sum(self.vault.values()), cues=dict(self.cues)),
            'totals': dict(cost_hundredths=COST, wagered_hundredths=COST * size, payout_hundredths=win,
                           base_hundredths=c['base'], free_hundredths=win - c['base']),
            'rtp': win / (size * COST),
            'raw_rtp': raw_mean,
            'raw_rtp_ci_95': [raw_mean + sign * 1.96 * raw_std / math.sqrt(c['rounds']) for sign in (-1, 1)],
            'gt_zero_frequency': 1 - self.dist[0] / size,
            'gt_cost_frequency': gt_cost / size,
            'hunt_frequency': c['hunt_mass'] / size,
            'vault_frequency': c['vault_mass'] / size,
            'std': weighted_std,
            'max': dict(hundredths=self.maximum, multiplier=self.maximum / COST,
                        count=len(self.max_ids), ids=self.max_ids, frequency=self.dist[self.maximum] / size),
            'weighted_breakdown': dict(base_rtp=c['base'] / (size * COST), free_rtp=(win - c['base']) / (size * COST)),
            'feature': dict(free_spins=c['free_spins'], blank_free_spins=c['blank_free_spins'],
                            blank_free_frequency=c['blank_free_spins'] / c['free_spins'] if c['free_spins'] else None,
                            median_free_return=median(self.feature), median_hunt_return=median(self.hunts),
                            below_five_frequency=sum(w for p,w in self.hunts.items() if p < 500)/c['hunt_mass'] if c['hunt_mass'] else None,
                            vault_prize_rows={p: self.vault[p] for p, _ in VAULT},
                            top_vault_prize=jackpot_payout, top_vault_ids=self.jackpot_ids,
                            unique_round_payouts=len(self.raw)),
        }


def validate_calibration(totals, class_weights):
    zeros = totals.raw[0]
    count = totals.count['rounds']
    if not 0 < zeros < count:
        raise ValueError('calibration requires both payout classes')
    positive_weight = RULES['calibration_weight']
    if class_weights[True] != positive_weight:
        raise ValueError('wrong calibrated weight for positive outcomes')
    rtp_target = Fraction(str(RULES['target_rtp']))
    winning_marks = sum(amount * n for amount, n in totals.raw.items())
    weight = class_weights[False]
    ideal_total = Fraction(positive_weight * winning_marks, COST) / rtp_target
    effective_total = positive_weight * (count - zeros) + weight * zeros
    error = abs(effective_total - ideal_total)
    if error > Fraction(zeros, 2) or (error == Fraction(zeros, 2) and weight % 2) or effective_total >= 2**64:
        raise ValueError('wrong calibrated weight for zero outcomes')


def audit_directory(directory):
    root = Path(directory)
    files = {'index.json', MODE['events'], MODE['weights']}
    if {p.name for p in root.iterdir()} != files:
        raise ValueError('submission must contain exactly the three indexed files')
    index = json.loads((root / 'index.json').read_text(encoding='utf-8'), object_pairs_hook=unique_keys)
    if not exact(index, {'modes': [MODE]}):
        raise ValueError('index.json does not match the base mode contract')
    full, demo = Summary(), Summary()
    weights = {}
    max_bytes = 0
    demo_digest = hashlib.sha256()
    csv_stream = csv_rows(root / MODE['weights'])
    books = books_zst(root / MODE['events'])
    for number, (entry, row) in enumerate(zip_longest(books, csv_stream, fillvalue=MISSING), 1):
        if entry is MISSING or row is MISSING:
            raise ValueError(f'books and lookup row counts disagree at id {number}')
        book, book_bytes = entry
        row_id, weight, payout = row
        if row_id != number or type(book) is not dict or book.get('id') != number:
            raise ValueError(f'expected book id and CSV id {number}')
        info = replay(book)
        if payout != book['payoutMultiplier']:
            raise ValueError(f'CSV payoutMultiplier mismatch at id {row_id}')
        if weight <= 0 or weights.setdefault(payout > 0, weight) != weight:
            raise ValueError(f'wrong payout-class weight at id {row_id}')
        full.add(book, weight, info)
        max_bytes = max(max_bytes, book_bytes)
        if number <= RULES['demo_rounds']:
            demo.add(book, RULES['calibration_weight'], info)
            demo_digest.update(json.dumps(book, separators=(',', ':')).encode() + b'\n')
    validate_calibration(full, weights)
    positives = RULES['calibration_weight']
    loss = round((sum(p*n for p,n in demo.raw.items()) * positives /
                  (COST * Fraction(str(RULES['target_rtp']))) -
                  (demo.count['rounds'] - demo.raw[0]) * positives) / demo.raw[0])
    demo.dist[0] = loss * demo.raw[0]
    validate_calibration(demo, {True: positives, False: loss})
    return dict(**full.report(), weights=dict(winning=weights[True], zero=weights[False]),
                max_book_bytes=max_bytes, demo=dict(**demo.report(), weights=dict(winning=positives, zero=loss)),
                demo_prefix_sha256=demo_digest.hexdigest(),
                hashes={name: hash_file(root / name) for name in sorted(files)},
                sizes={name: (root / name).stat().st_size for name in sorted(files)})


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('directory', type=Path)
    args = parser.parse_args()
    print(json.dumps(audit_directory(args.directory), indent=2))


if __name__ == '__main__':
    main()