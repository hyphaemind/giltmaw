import json
from pathlib import Path
from types import SimpleNamespace

from studio_math.config_builder import build_paytable, special_symbols
from studio_math.sdk_bridge import prepare_game_imports
from studio_schemas.game_schema import load_game

GAME = Path(__file__).resolve().parents[2]
spec = load_game(GAME, validate=False)
prepare_game_imports(spec.sdk_game_dir)
config = SimpleNamespace(
    paylines=dict(enumerate(spec.data['mechanics']['paylines'])),
    special_symbols=special_symbols(spec),
)
config.paytable = build_paytable(config, spec)
rules = spec.math
boards = json.loads((GAME / rules['boards']).read_text())
