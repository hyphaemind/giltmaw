from itertools import accumulate
from pathlib import Path
from types import SimpleNamespace

import yaml

from sdk_setup import configure_sdk

GAME = Path(__file__).resolve().parents[2]
SDK = configure_sdk()
spec = yaml.safe_load((GAME / 'game.yaml').read_text(encoding='utf-8'))
rules = spec['math']
pays = {s['id']: s['pays'] for s in spec['symbols']}
reels, rows = spec['board']['reels'], spec['board']['rows']
config = SimpleNamespace(
    paylines=dict(enumerate(spec['mechanics']['paylines'])),
    special_symbols={},
    paytable={(n, symbol): win for symbol, amounts in pays.items() for n, win in amounts.items()},
)
pools = {}
for mode, weights in rules['weights'].items():
    if weights.keys() != pays.keys() or any(type(n) is not int or n <= 0 for n in weights.values()):
        raise ValueError(f'Invalid {mode} symbol weights')
    pools[mode] = ''.join(k * n for k, n in weights.items())
vault_prizes = tuple(tier['marks'] for tier in rules['vault'])
vault_bounds = tuple(accumulate(tier['weight'] for tier in rules['vault']))
if (len(rules['multipliers']) != rules['armor'] + 1 or
        any(type(n) is not int or n <= 0 or n % 10 for n in vault_prizes) or
        any(type(tier['weight']) is not int or tier['weight'] <= 0 for tier in rules['vault']) or
        any(set(table) != {3, 4, 5} or any(type(n) is not int or n <= 0 or n % 10 for n in table.values())
            for table in pays.values())):
    raise ValueError('Invalid line or vault rules')


def metadata():
    powers, breath = rules['powers'], rules['breath']
    return dict(pays={sym: [table[n] for n in (3, 4, 5)] for sym, table in pays.items()},
                multipliers=rules['multipliers'], vault=list(vault_prizes), weights=rules['weights'],
                huntSpins=rules['hunt_spins'], chest=powers['chest'], ignite=powers['ignite_column'],
                orb=powers['orb'], fireBase=breath['base'], fireCrown=breath['per_crown'],
                fireThreshold=breath['threshold'])
