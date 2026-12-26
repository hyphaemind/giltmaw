import os
import subprocess
import sys
from functools import cache
from pathlib import Path

SDK_PIN = '141b4e89065ac4400769709a919259a923430c4d'
SDK_URL = 'https://github.com/engineio/math-sdk.git'


@cache
def configure_sdk():
    location = os.environ.get('MATH_SDK_DIR')
    if not location:
        raise RuntimeError(f'Set MATH_SDK_DIR to the public Math SDK checkout at {SDK_PIN} ({SDK_URL})')
    root = Path(location).expanduser().resolve()
    try:
        head = subprocess.check_output(['git', '-C', str(root), 'rev-parse', 'HEAD'], text=True, stderr=subprocess.STDOUT).strip()
        dirty = subprocess.run(['git', '-C', str(root), 'diff', '--quiet', 'HEAD', '--', 'src', 'utils'], check=False).returncode
    except (OSError, subprocess.CalledProcessError) as exc:
        raise RuntimeError(f'Could not read Math SDK checkout: {root}') from exc
    if head != SDK_PIN or dirty or not (root / 'src/state/books.py').is_file():
        raise RuntimeError(f'Expected clean Math SDK source at {SDK_PIN}; got {head} at {root}')
    sys.path.insert(0, str(root))
    return SDK_PIN
