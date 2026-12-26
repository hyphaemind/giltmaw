from .game_config import config, pays, reels, rows, rules
from src.calculations.lines import Lines
from src.calculations.symbol import Symbol, SymbolDefinition

symbols = {name: Symbol(SymbolDefinition(name, config, table)) for name, table in pays.items()}


def evaluate(board, multiplier):
    if len(board) != rows or any(len(row) != reels for row in board):
        raise ValueError('Invalid board size')
    columns = [[symbols[k] for k in column] for column in zip(*board)]
    result = Lines.get_lines(columns, config, multiplier_method='global', global_multiplier=multiplier)
    matched = {w['symbol'] for w in result['wins']}
    cells = ''.join(board)
    gems, crowns = cells.count('E'), cells.count('C')
    breath = rules['breath']
    fire = gems >= breath['threshold']
    bonus = breath['base'] + breath['per_crown'] * crowns if fire else 0
    powers = rules['powers']
    chest = powers['chest'] if 'K' in matched else 0
    orb = powers['orb'] if 'O' in matched else 1
    hits = [dict(row=w['positions'][0]['row'], n=w['kind'], symbol=w['symbol'], win=int(w['win']) * orb)
            for w in result['wins']]
    lit = [i for i, col in enumerate(columns) if symbols['C'] in col] if 'T' in matched else []
    return dict(hits=hits, line=int(result['totalWin']) * orb, lineMultiplier=multiplier, fire=fire, bonus=bonus,
                gems=gems, crowns=crowns, chest=chest, orb=orb, columns=lit, ignite=len(lit) * powers['ignite_column'])
