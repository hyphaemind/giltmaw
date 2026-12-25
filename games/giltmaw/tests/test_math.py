import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'math'))
from giltmaw.gamestate import start, settle, hunt


class HuntTests(unittest.TestCase):
    plain = ['KOSCT', 'CSOTK', 'OTKKS', 'TCKOS']

    def test_one_miss_closes_the_paid_round(self):
        miss = settle(start(), self.plain)
        self.assertEqual(miss['next'], dict(armor=3, free=0, marks=0, done=True))
        with self.assertRaises(ValueError):
            settle(miss['next'], self.plain)

    def test_double_sword_triggers_only_one_hunt_and_one_strike(self):
        board = ['SSSTO', 'SSSKC', *self.plain[2:]]
        hit = settle(start(), board)
        self.assertEqual((hit['total'], hit['damage'], hit['freeAward']), (240, 1, 7))
        second = settle(hit['next'], board)
        self.assertEqual((second['next']['free'], second['next']['armor']), (6, 1))
        third = settle(second['next'], board)
        self.assertEqual((third['next']['free'], third['next']['armor']), (6, 0))
        extra = settle(third['next'], board)
        self.assertEqual((extra['damage'], extra['freeAward'], extra['vault']), (0, 0, 0))

    def test_last_scale_reserves_final_vault_turn(self):
        hit = settle(dict(start(), armor=1, free=1), [*self.plain[:3], 'SSSTO'])
        self.assertEqual(hit['next'], dict(armor=0, free=1, marks=240, done=False))
        end = settle(hit['next'], self.plain)
        self.assertEqual(end['next'], dict(armor=0, free=0, marks=1440, done=True))
        self.assertEqual(settle(dict(start(), armor=1, free=1), self.plain)['total'], 0)

    def test_key_and_orb_double_only_lines(self):
        board = ['KKKCT','OOOOK','SCTOE','OTKSC']
        self.assertEqual(settle(start(), board)['total'], 1040)
        self.assertEqual(settle(dict(start(), free=1), board)['total'], 1980)

    def test_torch_and_fire_count_different_things(self):
        spin = settle(start(), ['CESTK','CKEST','TTTTT','EKSCT'])
        self.assertEqual(spin['columns'], [0,3])
        self.assertEqual((spin['ignite'], spin['bonus'], spin['total']), (40,110,2150))

    def test_books_reconcile_and_do_not_reuse_a_fixed_deck(self):
        sizes, seen = set(), set()
        for seed in range(1, 2001):
            book = hunt(seed)
            events = book['events']
            seen.add(tuple(events[1]['board']))
            spins = [e for e in events if e['type']=='settle']
            sizes.add(len(spins))
            self.assertEqual(sum(not e['usedFree'] for e in spins), 1)
            self.assertEqual(book['payoutMultiplier'], sum(e['total'] for e in spins))
            self.assertEqual(book['payoutMultiplier'], events[-1]['marks'])
            self.assertEqual(book['payoutMultiplier'] % 10, 0)
            self.assertEqual(sum(e['type']=='vaultGift' for e in events), int(events[-1]['victory']))
        self.assertEqual(sizes, {1,8,9})
        self.assertGreater(len(seen), 1990)
        self.assertEqual(hunt(12), hunt(12))


if __name__ == '__main__':
    unittest.main()
