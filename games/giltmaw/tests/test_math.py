import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'math'))
from giltmaw.gamestate import start, settle, hunt


class HuntTests(unittest.TestCase):
    plain = ['KOSCT', 'CSOTK', 'OTKKS', 'TCKOS']

    def test_no_fake_hit(self):
        result = settle(start(), ['KSSSS', *self.plain[1:]])
        self.assertEqual((result['total'], result['damage'], result['freeAward']), (0, 0, 0))

    def test_last_scale_reserves_free_spin(self):
        state = dict(start(), armor=1, supply=1)
        hit = settle(state, [*self.plain[:3], 'SSSTO'])
        self.assertEqual(hit['next'], dict(armor=0, supply=0, free=1, marks=6, done=False))
        free = settle(hit['next'], ['KKKKK', *self.plain[1:]])
        self.assertEqual(free['next'], dict(armor=0, supply=0, free=0, marks=54, done=True))
        with self.assertRaises(ValueError):
            settle(free['next'], self.plain)

    def test_free_doubles_only_lines(self):
        hit = settle(dict(start(), free=1), ['SSSEC','EKOST','TKESC','COTSK'])
        self.assertEqual((hit['line'], hit['bonus'], hit['total'], hit['freeAward']), (12,20,32,0))

    def test_simulation(self):
        outcomes = set()
        for seed in range(500):
            book = hunt(seed)
            self.assertEqual(book['events'][-1]['type'], 'huntEnd')
            turns = [e for e in book['events'] if e['type']=='settle']
            self.assertLessEqual(len(turns), 11)
            self.assertEqual(sum(e['total'] for e in turns), turns[-1]['next']['marks'])
            self.assertTrue(turns[-1]['next']['done'])
            outcomes.add(turns[-1]['next']['armor']==0)
        self.assertEqual(outcomes, {True, False})


if __name__ == '__main__':
    unittest.main()
