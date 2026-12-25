import argparse
import csv
import hashlib
import io
import json
import math
from collections import Counter
from itertools import zip_longest
from pathlib import Path

LINE_PAYS = {3: 120, 4: 350, 5: 2000}
VALID_SYMBOLS = frozenset('CSKETO')
_MISSING = object()


def _exact_equal(actual, expected):
    if type(actual) is not type(expected):
        return False
    if isinstance(actual, dict):
        return actual.keys() == expected.keys() and all(_exact_equal(actual[k], expected[k]) for k in actual)
    if isinstance(actual, list):
        return len(actual) == len(expected) and all(_exact_equal(x, y) for x, y in zip(actual, expected))
    return actual == expected


def _validate_board(board):
    if type(board) is not list or len(board) != 4:
        raise ValueError('board must have 4 rows')
    for row in board:
        if type(row) is not str or len(row) != 5 or any(ch not in VALID_SYMBOLS for ch in row):
            raise ValueError('invalid board row')


def _evaluate_board(board, used_free):
    hits = []
    for row_idx, strip in enumerate(board):
        sym = strip[0]
        run = 1
        while run < 5 and strip[run] == sym:
            run += 1
        if run >= 3:
            hits.append({'row': row_idx, 'n': run, 'symbol': sym})
    matched = {hit['symbol'] for hit in hits}
    cells = ''.join(board)
    gems = cells.count('E')
    crowns = cells.count('C')
    fire = gems >= 3
    bonus = 50 + 20 * crowns if fire else 0
    chest = 100 if 'K' in matched else 0
    orb = 2 if 'O' in matched else 1
    columns = [i for i in range(5) if any(board[r][i] == 'C' for r in range(4))] if 'T' in matched else []
    ignite = 20 * len(columns)
    line_base = sum(LINE_PAYS[hit['n']] for hit in hits)
    line = line_base * (2 if used_free else 1) * orb
    return {
        'hits': hits,
        'matched': matched,
        'line': line,
        'fire': fire,
        'bonus': bonus,
        'gems': gems,
        'crowns': crowns,
        'chest': chest,
        'orb': orb,
        'columns': columns,
        'ignite': ignite,
    }


def _build_spin_events(start_index, board, state):
    used_free = state['free'] > 0
    score = _evaluate_board(board, used_free)
    damage = 1 if state['armor'] > 0 and 'S' in score['matched'] else 0
    next_armor = state['armor'] - damage
    broke_last = damage > 0 and next_armor == 0
    free_award = (7 if damage and not used_free else 0) + (1 if broke_last else 0)
    next_free = state['free'] - int(used_free) + free_award
    vault = 1200 if used_free and state['armor'] == 0 and state['free'] == 1 else 0
    total = score['line'] + score['bonus'] + score['ignite'] + score['chest'] + vault
    next_state = {
        'armor': next_armor,
        'free': next_free,
        'marks': state['marks'] + total,
        'done': next_free == 0,
    }
    events = []
    cues = []
    idx = start_index

    def emit(kind, **fields):
        nonlocal idx
        events.append({'index': idx, 'type': kind, **fields})
        cues.append(kind)
        idx += 1

    if damage:
        emit('bladeStrike', damage=damage, freeAward=free_award)
    if score['fire']:
        emit('dragonfire', crowns=score['crowns'], bonus=score['bonus'])
    if score['chest']:
        emit('chest', marks=score['chest'])
    if score['orb'] > 1:
        emit('orb', factor=score['orb'])
    if score['columns']:
        emit('ignite', columns=score['columns'], marks=score['ignite'])
    if broke_last:
        emit('vaultEnter', free=next_free)
    if vault:
        emit('vaultGift', marks=vault)
    events.append({
        'index': idx,
        'type': 'settle',
        'hits': score['hits'],
        'line': score['line'],
        'fire': score['fire'],
        'bonus': score['bonus'],
        'gems': score['gems'],
        'crowns': score['crowns'],
        'chest': score['chest'],
        'orb': score['orb'],
        'columns': score['columns'],
        'ignite': score['ignite'],
        'vault': vault,
        'damage': damage,
        'freeAward': free_award,
        'total': total,
        'usedFree': used_free,
        'next': next_state,
    })
    return events, next_state, total, cues, damage > 0 and not used_free


def _replay_book(book):
    if type(book) is not dict:
        raise ValueError('book must be a dict')
    book_id = book.get('id')
    if type(book_id) is not int or book_id < 0:
        raise ValueError('book id must be a nonnegative integer')
    if book.get('criteria') != 'base':
        raise ValueError('book criteria must be base')
    payout = book.get('payoutMultiplier')
    if type(payout) is not int or payout < 0:
        raise ValueError('payoutMultiplier must be a nonnegative integer')
    base_wins = book.get('baseGameWins')
    if type(base_wins) is not float or not math.isfinite(base_wins):
        raise ValueError('baseGameWins must be a finite float')
    free_wins = book.get('freeGameWins')
    if type(free_wins) is not float or not math.isfinite(free_wins):
        raise ValueError('freeGameWins must be a finite float')
    events = book.get('events')
    if type(events) is not list or not events:
        raise ValueError('book events must be a non-empty list')

    state = {'armor': 3, 'free': 0, 'marks': 0, 'done': False}
    if not _exact_equal(events[0], {'index': 0, 'type': 'huntStart', 'state': dict(state)}):
        raise ValueError('invalid huntStart event')

    pos = 1
    base_marks = 0
    free_marks = 0
    base_reveals = 0
    spins = 0
    scoring_spins = 0
    triggered_hunt = False
    cues = Counter()

    while not state['done']:
        if pos >= len(events):
            raise ValueError('missing reveal event')
        reveal = events[pos]
        if type(reveal) is not dict:
            raise ValueError('reveal event must be a dict')
        board = reveal.get('board')
        _validate_board(board)
        used_free = state['free'] > 0
        if not _exact_equal(reveal, {'index': pos, 'type': 'reveal', 'board': board, 'usedFree': used_free}):
            raise ValueError(f'reveal mismatch at index {pos}')
        if not used_free:
            base_reveals += 1
            if base_reveals > 1:
                raise ValueError('only one base reveal allowed')
        expected_tail, next_state, spin_total, spin_cues, triggered = _build_spin_events(pos + 1, board, state)
        end_pos = pos + 1 + len(expected_tail)
        if end_pos > len(events):
            raise ValueError('truncated spin events')
        for actual, expected in zip(events[pos + 1:end_pos], expected_tail):
            if not _exact_equal(actual, expected):
                raise ValueError(f'event mismatch at index {expected["index"]}')
        if used_free:
            free_marks += spin_total
        else:
            base_marks += spin_total
        if triggered:
            triggered_hunt = True
        spins += 1
        if spin_total > 0:
            scoring_spins += 1
        cues.update(spin_cues)
        state = next_state
        pos = end_pos

    if base_reveals != 1:
        raise ValueError('expected exactly one base reveal')
    if pos >= len(events):
        raise ValueError('missing huntEnd event')
    expected_end = {'index': pos, 'type': 'huntEnd', 'marks': state['marks'], 'victory': state['armor'] == 0}
    if not _exact_equal(events[pos], expected_end):
        raise ValueError('invalid huntEnd event')
    if pos + 1 != len(events):
        raise ValueError('unexpected trailing events after huntEnd')
    if payout != state['marks']:
        raise ValueError('payoutMultiplier does not equal accumulated marks')
    if abs(base_wins - base_marks / 100.0) > 1e-9:
        raise ValueError('baseGameWins mismatch')
    if abs(free_wins - free_marks / 100.0) > 1e-9:
        raise ValueError('freeGameWins mismatch')

    return {
        'payout': payout,
        'base_marks': base_marks,
        'free_marks': free_marks,
        'spins': spins,
        'scoring_spins': scoring_spins,
        'triggered_hunt': triggered_hunt,
        'victory': state['armor'] == 0,
        'cues': cues,
    }


def check(book):
    _replay_book(book)


def _sha256_file(path):
    digest = hashlib.sha256()
    with path.open('rb') as handle:
        while chunk := handle.read(65536):
            digest.update(chunk)
    return digest.hexdigest()


def _check_index(index_path):
    data = json.loads(index_path.read_text(encoding='utf-8'))
    if type(data) is not dict:
        raise ValueError('index.json must be a JSON object')
    modes = data.get('modes')
    if type(modes) is not list or len(modes) != 1:
        raise ValueError('index.json must define a single mode')
    mode = modes[0]
    if type(mode) is not dict:
        raise ValueError('index.json mode must be an object')
    if mode.get('name') != 'base':
        raise ValueError('index.json mode name must be base')
    cost = mode.get('cost')
    if type(cost) not in (int, float) or cost != 1:
        raise ValueError('index.json mode cost must be 1')
    if mode.get('events') != 'books_base.jsonl.zst':
        raise ValueError('index.json events file mismatch')
    if mode.get('weights') != 'lookUpTable_base_0.csv':
        raise ValueError('index.json weights file mismatch')


def _parse_int_field(raw, label):
    if not raw.isascii() or not raw.isdigit() or int(raw) >= 2**64:
        raise ValueError(f'invalid {label}: {raw!r}')
    return int(raw)


def _iter_csv_rows(csv_path):
    with csv_path.open('r', encoding='utf-8', newline='') as handle:
        for row in csv.reader(handle, quoting=csv.QUOTE_NONE):
            if len(row) != 3:
                raise ValueError('CSV row must have 3 columns')
            yield (
                _parse_int_field(row[0], 'csv id'),
                _parse_int_field(row[1], 'csv weight'),
                _parse_int_field(row[2], 'csv payoutMultiplier'),
            )


def _iter_books_zst(books_path):
    import zstandard

    with books_path.open('rb') as raw_handle:
        dctx = zstandard.ZstdDecompressor()
        with dctx.stream_reader(raw_handle) as reader:
            text_stream = io.TextIOWrapper(reader, encoding='utf-8')
            for line in text_stream:
                stripped = line.rstrip('\r\n')
                if not stripped:
                    raise ValueError('empty line in books_base.jsonl.zst')
                yield json.loads(stripped)


def audit_directory(directory):
    root = Path(directory)
    index_path = root / 'index.json'
    books_path = root / 'books_base.jsonl.zst'
    csv_path = root / 'lookUpTable_base_0.csv'
    for path in (index_path, books_path, csv_path):
        if not path.is_file():
            raise ValueError(f'missing required file: {path}')
    _check_index(index_path)

    hunts = 0
    total_weight = 0
    total_payout_hundredths = 0
    sum_payout_sq = 0
    total_base_hundredths = 0
    total_free_hundredths = 0
    total_spins = 0
    scoring_spins = 0
    gt_zero = 0
    gt_cost = 0
    hunt_triggers = 0
    vault_entries = 0
    max_payout = -1
    at_max = 0
    cues = Counter()

    expected_id = 1
    for book, csv_row in zip_longest(_iter_books_zst(books_path), _iter_csv_rows(csv_path), fillvalue=_MISSING):
        if book is _MISSING:
            raise ValueError('extra rows in lookUpTable_base_0.csv')
        if csv_row is _MISSING:
            raise ValueError('missing rows in lookUpTable_base_0.csv')
        row_id, weight, csv_payout = csv_row
        if row_id != expected_id:
            raise ValueError(f'expected CSV id {expected_id}, got {row_id}')
        if weight != 1:
            raise ValueError(f'CSV weight must be 1 at id {row_id}')
        if not isinstance(book, dict) or book.get('id') != expected_id:
            raise ValueError(f'expected book id {expected_id}')
        info = _replay_book(book)
        payout = info['payout']
        if csv_payout != payout:
            raise ValueError(f'CSV payoutMultiplier mismatch at id {row_id}')

        hunts += 1
        total_weight += weight
        total_payout_hundredths += weight * payout
        sum_payout_sq += weight * payout * payout
        total_base_hundredths += weight * info['base_marks']
        total_free_hundredths += weight * info['free_marks']
        total_spins += info['spins']
        scoring_spins += info['scoring_spins']
        if payout > 0:
            gt_zero += weight
        if payout > 100:
            gt_cost += weight
        if info['triggered_hunt']:
            hunt_triggers += weight
        if info['victory']:
            vault_entries += weight
        if payout > max_payout:
            max_payout = payout
            at_max = weight
        elif payout == max_payout:
            at_max += weight
        cues.update(info['cues'])
        expected_id += 1

    if not gt_zero:
        raise ValueError('no positive outcomes')

    total_wagered_hundredths = total_weight * 100
    rtp = total_payout_hundredths / total_wagered_hundredths
    var_h = (sum_payout_sq - (total_payout_hundredths * total_payout_hundredths) / hunts) / (hunts - 1) if hunts > 1 else 0.0
    std = math.sqrt(max(0.0, var_h)) / 100.0
    ci_half = 1.96 * std / math.sqrt(hunts)

    return {
        'counts': {
            'hunts': hunts,
            'total_weight': total_weight,
            'spins': total_spins,
            'scoring_spins': scoring_spins,
            'gt_zero': gt_zero,
            'gt_cost': gt_cost,
            'hunt_triggers': hunt_triggers,
            'vault_entries': vault_entries,
            'at_max': at_max,
            'cues': dict(cues),
        },
        'totals': {
            'cost_hundredths': 100,
            'wagered_hundredths': total_wagered_hundredths,
            'payout_hundredths': total_payout_hundredths,
            'base_hundredths': total_base_hundredths,
            'free_hundredths': total_free_hundredths,
        },
        'rtp': rtp,
        'gt_zero_frequency': gt_zero / total_weight,
        'gt_cost_frequency': gt_cost / total_weight,
        'hunt_frequency': hunt_triggers / total_weight,
        'vault_frequency': vault_entries / total_weight,
        'std': std,
        'ci_95': [rtp - ci_half, rtp + ci_half],
        'max': {
            'hundredths': max_payout,
            'multiplier': max_payout / 100.0,
            'count': at_max,
        },
        'weighted_breakdown': {
            'base_hundredths': total_base_hundredths,
            'free_hundredths': total_free_hundredths,
            'base_rtp': total_base_hundredths / total_wagered_hundredths,
            'free_rtp': total_free_hundredths / total_wagered_hundredths,
            'base_share': total_base_hundredths / total_payout_hundredths if total_payout_hundredths else 0.0,
            'free_share': total_free_hundredths / total_payout_hundredths if total_payout_hundredths else 0.0,
        },
        'hashes': {
            'index.json': _sha256_file(index_path),
            'books_base.jsonl.zst': _sha256_file(books_path),
            'lookUpTable_base_0.csv': _sha256_file(csv_path),
        },
    }


def main(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument('directory')
    args = parser.parse_args(argv)
    print(json.dumps(audit_directory(args.directory), indent=2))


if __name__ == '__main__':
    main()