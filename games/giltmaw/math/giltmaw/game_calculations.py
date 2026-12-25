from .game_config import config, rules, spec
from src.calculations.lines import Lines
from src.calculations.symbol import Symbol, SymbolDefinition

symbols = {s['id']: SymbolDefinition(s['id'], config, s['pays']) for s in spec.symbols}


def evaluate(board, free):
    if len(board) != spec.rows()[0] or any(len(row) != len(spec.rows()) for row in board):
        raise ValueError('Invalid board size')
    reels = [[Symbol(symbols[k]) for k in column] for column in zip(*board)]
    result = Lines.get_lines(reels, config, multiplier_method='global',
                             global_multiplier=rules['free_multiplier'] if free else 1)
    hits = [dict(row=w['positions'][0]['row'], n=w['kind'], symbol=w['symbol']) for w in result['wins']]
    cells = ''.join(board)
    gems, crowns = cells.count('E'), cells.count('C')
    breath = rules['breath']
    fire = gems >= breath['threshold']
    bonus = breath['base'] + breath['per_crown'] * crowns if fire else 0
    powers = rules['powers']
    matched = {hit['symbol'] for hit in hits}
    chest = powers['chest'] if 'K' in matched else 0
    orb = powers['orb'] if 'O' in matched else 1
    columns = [i for i, col in enumerate(zip(*board)) if 'C' in col] if 'T' in matched else []
    return dict(hits=hits, line=int(result['totalWin']) * orb, fire=fire, bonus=bonus,
                gems=gems, crowns=crowns, chest=chest, orb=orb, columns=columns,
                ignite=len(columns) * powers['ignite_column'])