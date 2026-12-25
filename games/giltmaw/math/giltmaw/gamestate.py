from random import Random

from .game_config import rules, pools
from .game_calculations import evaluate
from .game_events import HuntBook


def start():
    return dict(armor=rules['armor'], free=0, marks=0, done=False)


def settle(state, board):
    if state['done']:
        raise ValueError('Closed round')
    free = state['free'] > 0
    score = evaluate(board, free)
    damage = int(state['armor'] > 0 and any(h['symbol'] == 'S' for h in score['hits']))
    armor = state['armor'] - damage
    award = rules['hunt_spins'] * damage if not free else int(damage and not armor)
    pending = state['free'] - int(free) + award
    score['vault'] = rules['powers']['vault'] if not state['armor'] and state['free'] == 1 else 0
    total = sum(score[k] for k in ('line', 'bonus', 'ignite', 'chest', 'vault'))
    after = dict(armor=armor, free=pending, marks=state['marks'] + total, done=not pending)
    return dict(**score, damage=damage, freeAward=award, total=total, usedFree=free, next=after)


def hunt(number):
    rng = Random(rules['seed'] + number)
    state = start()
    book = HuntBook(number, rules['mode'])
    book.emit('huntStart', state=state)
    while not state['done']:
        pool = pools['free' if state['free'] else 'base']
        cells = ''.join(rng.choice(pool) for _ in range(20))
        board = [cells[i:i+5] for i in range(0, 20, 5)]
        result = settle(state, board)
        if not state['free']:
            base = result['total']
        book.spin(board, result)
        state = result['next']
    total = state['marks']
    book.emit('huntEnd', marks=total, victory=not state['armor'])
    book.basegame_wins = base / rules['unit']
    book.freegame_wins = (total - base) / rules['unit']
    book.payout_multiplier = total / rules['unit']
    return book.to_json()
