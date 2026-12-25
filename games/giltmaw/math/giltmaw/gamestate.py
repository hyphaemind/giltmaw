from random import Random

from .game_config import rules, boards
from .game_calculations import evaluate
from .game_events import HuntBook


def start():
    return dict(armor=rules['armor'], supply=rules['supply'], free=0, marks=0, done=False)


def settle(state, board):
    if state['done']:
        raise ValueError('Closed hunt')
    free = state['free'] > 0
    score = evaluate(board, free)
    damage = min(state['armor'], sum(h['symbol'] == 'S' for h in score['hits']))
    award = 0 if free else damage
    score['vault'] = rules['powers']['vault'] if free and not state['armor'] else 0
    total = sum(score[k] for k in ('line', 'bonus', 'ignite', 'chest', 'vault'))
    armor = state['armor'] - damage
    supply = state['supply'] - int(not free)
    pending = state['free'] - int(free) + award
    after = dict(armor=armor, supply=supply, free=pending, marks=state['marks'] + total,
                 done=not pending and (not armor or not supply))
    return dict(**score, damage=damage, freeAward=award, total=total, usedFree=free, next=after)


def hunt(seed, showcase=False):
    rng = Random(seed)
    deck = {k: [list(rows) for rows in values] for k, values in boards.items()}
    if not showcase:
        for stack in deck.values():
            rng.shuffle(stack)
            for board in stack:
                rng.shuffle(board)
    state = start()
    book = HuntBook(seed, 'showcase' if showcase else 'hunt')
    book.emit('huntStart', state=state)
    while not state['done']:
        board = deck['extra' if state['free'] else 'base'].pop()
        result = settle(state, board)
        book.spin(board, result)
        state = result['next']
    book.emit('huntEnd', marks=state['marks'], victory=not state['armor'])
    return book.to_json()