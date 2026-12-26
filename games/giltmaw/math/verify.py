import json
import sys
from math import comb, isclose
from hashlib import sha256
from pathlib import Path

from audit import audit_directory
from giltmaw.game_config import GAME, SDK, rules, spec
from utils import rgs_verification as sdk


def spin_value(mode, factor=1):
    weights = rules['weights'][mode]
    p = {k: w / sum(weights.values()) for k, w in weights.items()}
    powers, fire = rules['powers'], rules['breath']
    crown, gem = p['C'], p['E']

    def line_hit(symbol):
        return 1 - (1 - p[symbol]**3)**4

    def emerald_tail(n):
        return 1 - sum(comb(n, i) * gem**i * (1-gem)**(n-i) for i in range(fire['threshold']))

    other_orb = 1 - (1 - p['O']**3)**3
    lines = 0
    for symbol in spec['symbols']:
        k = symbol['id']
        x = p[k]
        run = sum(value * x**n * (1-x if n < 5 else 1) for n, value in symbol['pays'].items())
        lines += 4 * run * (1 + (powers['orb'] - 1) * (1 if k == 'O' else other_orb))
    lines *= factor
    crown_column = 1 - (1-crown)**4
    front = crown_column - (1-p['T']**3)**4 + (1-crown-p['T']**3)**4
    torch = (3 * front + 2 * crown_column * line_hit('T')) * powers['ignite_column']
    breath = fire['base'] * emerald_tail(20) + fire['per_crown'] * 20 * crown * emerald_tail(19)
    return lines + torch + breath + powers['chest'] * line_hit('K'), line_hit('S')


def model():
    base, trigger = spin_value('base')
    free = [spin_value('free', x)[0] for x in rules['multipliers']]
    strike = spin_value('free')[1]
    prize = sum(t['marks']*t['weight'] for t in rules['vault']) / sum(t['weight'] for t in rules['vault'])
    state = [0., 1., 0., 0.]
    feature = 0
    for _ in range(rules['hunt_spins']):
        feature += sum(p*ev for p,ev in zip(state, free))
        following = [0.] * len(state)
        for tier,p in enumerate(state):
            following[tier] += p*(1-strike)
            following[min(tier+1,3)] += p*strike
        state = following
    unlock = state[-1]
    feature = trigger * (feature + unlock*(free[-1]+prize))
    unit = rules['unit'] * rules['cost']
    return dict(rtp=(base+feature)/unit, base=base/unit, feature=feature/unit,
                trigger=trigger, vault=trigger*unlock, vault_mean=prize/unit)


def verify(root):
    report = audit_directory(root)
    fixtures = json.loads((GAME / 'frontend/src/fixtures/books.json').read_bytes())
    digest = sha256()
    for book in fixtures['books']:
        digest.update(json.dumps(book, separators=(',', ':')).encode() + b'\n')
    if fixtures['sdk'] != SDK or digest.hexdigest() != report['demo_prefix_sha256']:
        raise ValueError('Demo recordings differ from the full package prefix')
    if report['max_book_bytes'] > 2**20 or report['max']['multiplier'] < 1000:
        raise ValueError('Book size or peak outside design limits')
    if report['feature']['median_hunt_return'] <= 10 or report['feature']['blank_free_frequency'] >= .5:
        raise ValueError('Feature below design floor')
    if not all(report['feature']['vault_prize_rows'].values()):
        raise ValueError('Unreachable vault prize')
    dist, payouts, size, low, high = sdk.verify_lookup_format(str(root / 'lookUpTable_base_0.csv'))
    books, events = sdk.verify_books_and_payout_mults(str(root / 'books_base.jsonl.zst'))
    sdk.compare_payout_values(books, payouts)
    stats = sdk.get_lut_statistics('base', dist, 1, payouts, size, low, high, events)
    issues = sdk.verify_submission_limits([stats])
    risks = sdk.get_risk_failures(stats)
    analytical = model()
    if issues or risks or len(books) != rules['rounds'] or events > 10_000_000:
        raise ValueError((issues, risks, len(books), events))
    if not isclose(stats.rtp, report['rtp'], abs_tol=1e-12):
        raise ValueError('SDK and replay RTP disagree')
    for value in (report['rtp'], analytical['rtp']):
        if abs(value-rules['target_rtp']) > rules['tolerance']:
            raise ValueError(f'Outside design band: {value}')
    if not isclose(stats.std, report['std'], rel_tol=1e-7) or events != report['counts']['events']:
        raise ValueError('Event count or volatility disagreement')
    if abs(report['rtp'] - rules['target_rtp']) > 1e-6:
        raise ValueError('Weight calibration missed target')
    return dict(sdk_commit=SDK, model=analytical, artifact=report, sdk=dict(events=events, population_std=stats.std,
                submission_issues=issues, risk_failures=risks))


if __name__ == '__main__':
    print(json.dumps(verify(Path(sys.argv[1])), indent=2))