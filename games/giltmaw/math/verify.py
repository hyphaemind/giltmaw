import json
import sys
from math import comb, isclose
from pathlib import Path

from audit import audit_directory
from giltmaw.game_config import rules, spec
from utils import rgs_verification as sdk


def spin_value(mode):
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
    for symbol in spec.symbols:
        k = symbol['id']
        x = p[k]
        run = sum(value * x**n * (1-x if n < 5 else 1) for n, value in symbol['pays'].items())
        lines += 4 * run * (1 + (powers['orb'] - 1) * (1 if k == 'O' else other_orb))
    if mode == 'free':
        lines *= rules['free_multiplier']
    crown_column = 1 - (1-crown)**4
    front = crown_column - (1-p['T']**3)**4 + (1-crown-p['T']**3)**4
    torch = (3 * front + 2 * crown_column * line_hit('T')) * powers['ignite_column']
    breath = fire['base'] * emerald_tail(20) + fire['per_crown'] * 20 * crown * emerald_tail(19)
    return lines + torch + breath + powers['chest'] * line_hit('K'), line_hit('S')


def model():
    base, trigger = spin_value('base')
    free, strike = spin_value('free')
    n = rules['hunt_spins']
    unlock = 1 - sum(comb(n, i) * strike**i * (1-strike)**(n-i) for i in range(rules['armor']-1))
    feature = trigger * (n * free + unlock * (free + rules['powers']['vault']))
    unit = rules['unit'] * rules['cost']
    return dict(rtp=(base+feature)/unit, base=base/unit, feature=feature/unit,
                trigger=trigger, vault=trigger*unlock)


def verify(root):
    report = audit_directory(root)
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
    return dict(model=analytical, artifact=report, sdk=dict(events=events, population_std=stats.std,
                submission_issues=issues, risk_failures=risks))


if __name__ == '__main__':
    print(json.dumps(verify(Path(sys.argv[1])), indent=2))
