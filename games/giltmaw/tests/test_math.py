import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'math'))
from giltmaw.gamestate import hunt, settle, start


class HuntTests(unittest.TestCase):
    plain = ['KOSCT', 'CSOTK', 'OTKKS', 'TCKOS']

    def test_sword_peak_and_hunt_value(self):
        from statistics import median
        high = settle(start(), ['SSSSS', *self.plain[1:]])
        self.assertEqual(high['line'], 2500)
        sample = [hunt(i) for i in range(1, 4097)]
        self.assertGreater(median(b['payoutMultiplier'] for b in sample if len(b['events'])>12), 1000)

    def test_peak_recording_comes_from_the_generator(self):
        peak = json.loads(Path(__file__).with_name('peak.json').read_bytes())
        self.assertEqual(peak, hunt(257260))
        self.assertEqual(peak['payoutMultiplier'], 116420)

    def test_one_miss_closes_the_paid_round(self):
        miss = settle(start(), self.plain)
        self.assertEqual(miss['next'], dict(armor=3, free=0, marks=0, done=True))
        with self.assertRaises(ValueError):
            settle(miss['next'], self.plain)

    def test_scale_tiers_use_pre_spin_armor_and_break_once(self):
        board = ['SSSTO', 'SSSSK', *self.plain[2:]]
        state = start()
        for factor, armor, free, award in [(1, 2, 7, 7), (2, 1, 6, 0), (3, 0, 6, 1), (5, 0, 5, 0)]:
            spin = settle(state, board)
            self.assertEqual((spin['lineMultiplier'], spin['line']), (factor, 520 * factor))
            self.assertEqual([h['win'] for h in spin['hits']], [100 * factor, 420 * factor])
            self.assertEqual((spin['damage'], spin['vault'], spin['freeAward']), (int(state['armor'] > 0), 0, award))
            state = spin['next']
            self.assertEqual((state['armor'], state['free']), (armor, free))

    def test_last_scale_adds_one_final_vault_turn_and_only_it_pays(self):
        hit = settle(dict(start(), armor=1, free=1), [*self.plain[:3], 'SSSTO'])
        self.assertEqual(hit['next'], dict(armor=0, free=1, marks=300, done=False))
        self.assertEqual(hit['vault'], 0)
        for roll, prize in [(0, 600), (6999, 600), (7000, 1500), (9200, 4000),
                            (9900, 12000), (9985, 110000), (9999, 110000)]:
            end = settle(hit['next'], self.plain, vault_roll=roll)
            self.assertEqual(end['vault'], prize)
            self.assertEqual(end['next'], dict(armor=0, free=0, marks=300 + prize, done=True))
        for roll in (None, -1, 10000, 0.0):
            with self.assertRaises(ValueError):
                settle(hit['next'], self.plain, vault_roll=roll)
        with self.assertRaises(ValueError):
            settle(start(), self.plain, vault_roll=0)
        self.assertEqual(settle(dict(start(), armor=1, free=1), self.plain)['total'], 0)

    def test_key_and_orb_double_only_lines(self):
        board = ['KKKCT', 'OOOOK', 'SCTOE', 'OTKSC']
        self.assertEqual(settle(start(), board)['total'], 500)
        free = settle(dict(start(), free=1, armor=1), board)
        self.assertEqual(free['total'], 1300)
        self.assertEqual([h['win'] for h in free['hits']], [360, 840])

    def test_torch_and_fire_count_different_things(self):
        spin = settle(start(), ['CESTK', 'CKEST', 'TTTTT', 'EKSCT'])
        self.assertEqual(spin['columns'], [0, 3])
        self.assertEqual((spin['ignite'], spin['bonus'], spin['total']), (40, 110, 1150))

    def test_books_reconcile_and_do_not_reuse_a_fixed_deck(self):
        sizes, seen = set(), set()
        for number in range(1, 2001):
            book = hunt(number)
            events = book['events']
            seen.add(tuple(events[1]['board']))
            spins = [e for e in events if e['type'] == 'settle']
            sizes.add(len(spins))
            self.assertEqual(book['id'], number)
            self.assertEqual(sum(not e['usedFree'] for e in spins), 1)
            self.assertEqual(book['payoutMultiplier'], sum(e['total'] for e in spins))
            self.assertEqual(book['payoutMultiplier'], events[-1]['marks'])
            self.assertEqual(book['payoutMultiplier'] % 10, 0)
            vault = [e['index'] for e in events if e['type'] == 'reveal' and 'vaultRoll' in e]
            self.assertEqual(vault, [max(e['index'] for e in events if e['type'] == 'reveal')] if events[-1]['victory'] else [])
            self.assertEqual(sum(e['type'] == 'vaultGift' for e in events), int(events[-1]['victory']))
            for spin in spins:
                self.assertEqual(sum(h['win'] for h in spin['hits']), spin['line'])
        self.assertEqual(sizes, {1, 8, 9})
        self.assertGreater(len(seen), 1990)
        self.assertEqual(hunt(12), hunt(12))


if __name__ == '__main__':
    unittest.main()