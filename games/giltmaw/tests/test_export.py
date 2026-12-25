import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'math'))
import audit
import stage_fixtures
import zstandard


class PackageTests(unittest.TestCase):
    def test_stream_matches_csv_in_row_order(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / 'results'
            stage_fixtures.package(root, 120, 1)
            mode, = json.loads((root / 'index.json').read_bytes())['modes']
            self.assertEqual((mode['name'], mode['cost']), ('base', 1))
            with zstandard.open(root / mode['events'], 'rt') as stream:
                books = list(map(json.loads, stream))
            rows = (root / mode['weights']).read_text().splitlines()
            self.assertEqual(len(books), 120)
            self.assertEqual(rows, [f"{i},1,{b['payoutMultiplier']}" for i,b in enumerate(books, 1)])
            self.assertEqual(books[55]['payoutMultiplier'], 2100)
            self.assertEqual(audit.audit_directory(root)['counts']['total_weight'], 120)
            books[55]['events'][-2]['total'] += 10
            with self.assertRaisesRegex(ValueError, 'event mismatch'):
                audit.check(books[55])
            csv = root / mode['weights']
            csv.write_text('\n'.join(rows[:55] + ['56,1,0'] + rows[56:]) + '\n')
            with self.assertRaisesRegex(ValueError, 'CSV payoutMultiplier mismatch'):
                audit.audit_directory(root)
            csv.write_text('\n'.join(rows) + '\n')
            books[55]['events'][-2]['total'] -= 10
            books[0]['id'] = 2
            with zstandard.open(root / mode['events'], 'wt') as stream:
                for book in books:
                    stream.write(json.dumps(book) + '\n')
            with self.assertRaisesRegex(ValueError, 'book id'):
                audit.audit_directory(root)
            del mode['events']
            (root / 'index.json').write_text(json.dumps({'modes': [mode]}))
            with self.assertRaisesRegex(ValueError, 'events file'):
                audit.audit_directory(root)


if __name__ == '__main__':
    unittest.main()