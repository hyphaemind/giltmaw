from bisect import bisect_right
from random import Random

from .game_config import pools, reels, rows, rules, vault_bounds, vault_prizes
from .game_calculations import evaluate
from .game_events import HuntBook


def start():
    return dict(armor=rules['armor'], free=0, marks=0, done=False)


def final_vault_turn(state):
    return state['armor'] == 0 and state['free'] == 1


def settle(state, board, *, vault_roll=None):
    if state['done']:
        raise ValueError('Closed round')
    free = state['free'] > 0
    tier = rules['armor'] - state['armor'] if free else 0
    score = evaluate(board, rules['multipliers'][tier])
    damage = int(state['armor'] > 0 and any(h['symbol'] == 'S' for h in score['hits']))
    armor = state['armor'] - damage
    award = rules['hunt_spins'] * damage if not free else int(damage and not armor)
    pending = state['free'] - int(free) + award
    if final_vault_turn(state):
        if type(vault_roll) is not int or not 0 <= vault_roll < vault_bounds[-1]:
            raise ValueError('Final vault turn requires a valid roll')
        score['vault'] = vault_prizes[bisect_right(vault_bounds, vault_roll)]
    elif vault_roll is not None:
        raise ValueError('Vault roll is only allowed on the final vault turn')
    else:
        score['vault'] = 0
    total = sum(score[k] for k in ('line', 'bonus', 'ignite', 'chest', 'vault'))
    after = dict(armor=armor, free=pending, marks=state['marks'] + total, done=not pending)
    return dict(**score, damage=damage, freeAward=award, total=total, usedFree=free, next=after)


def hunt(number):
    rng = Random(rules['seed'] + number)
    state = start()
    book = HuntBook(number, rules['mode'])
    book.emit('huntStart', state=state)
    while not state['done']:
        free = state['free'] > 0
        pool = pools['free' if free else 'base']
        board = [''.join(rng.choice(pool) for _ in range(reels)) for _ in range(rows)]
        roll = rng.randrange(vault_bounds[-1]) if final_vault_turn(state) else None
        result = settle(state, board, vault_roll=roll)
        if not free:
            base = result['total']
        book.spin(board, result, roll)
        state = result['next']
    total = state['marks']
    book.emit('huntEnd', marks=total, victory=not state['armor'])
    book.basegame_wins = base / rules['unit']
    book.freegame_wins = (total - base) / rules['unit']
    book.payout_multiplier = total / rules['unit']
    return book.to_json()
