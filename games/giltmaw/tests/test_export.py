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
            loss = int(rows[55].split(',')[1])
            self.assertGreater(loss, 0)
            self.assertEqual(rows, [f"{i},{1000000 if b['payoutMultiplier'] else loss},{b['payoutMultiplier']}" for i,b in enumerate(books, 1)])
            self.assertEqual(books[55]['payoutMultiplier'], 0)
            report = audit.audit_directory(root)
            self.assertAlmostEqual(report['rtp'], 0.9635, places=6)
            self.assertAlmostEqual(report['demo']['rtp'], 0.9635, places=6)
            self.assertGreater(report['feature']['median_hunt_return'], 0)
            books[55]['events'][-2]['total'] += 10
            with self.assertRaisesRegex(ValueError, 'event mismatch'):
                audit.check(books[55])
            csv = root / mode['weights']
            csv.write_text('\n'.join(rows[:55] + [f'56,{loss},10'] + rows[56:]) + '\n')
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
            with self.assertRaisesRegex(ValueError, 'index.json'):
                audit.audit_directory(root)


    def test_analytical_return_and_progression(self):
        from verify import model
        data = model()
        self.assertLess(abs(data['rtp'] - 0.9635), 0.0035)
        self.assertAlmostEqual(data['trigger'], 1 - (1 - .181**3)**4)
        self.assertTrue(0 < data['vault'] < data['trigger'])
        self.assertGreater(data['feature'], data['vault'] * 6)

    def test_weights_adapt_to_different_samples(self):
        for total in (91254329, 97763245, 101206410):
            win, zero = stage_fixtures.calibrate(1000000, 221000, total)
            self.assertAlmostEqual(total*win / ((221000*win+779000*zero)*100), .9635, places=6)


if __name__ == '__main__':
    unittest.main()