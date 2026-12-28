"""Run with python3 -B -m unittest discover -s tests. No network required."""
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'skills/poem-cuts/scripts'))
import poem

with tempfile.TemporaryDirectory() as home, patch.dict(os.environ, POEM_LIBRARY=home):
    import app


class Phrases(unittest.TestCase):
    def setUp(self):
        self.notes = poem.parse_paste('《甲》月亮绕过窗台，海浪没有来。\n《乙》小船停在远方。')
        for n in self.notes:
            n['words'] = list(n['markText'])  # legacy library
        self.pool = sorted(poem.excerpts(self.notes))
        self.draft = dict(title=[0,'窗台'], lines=[[[0,'月亮绕过窗台']], [[2,'小船停在远方']]],
                          scenes=['窗台','船舷','远方的灯'])

    def test_whole_clauses_and_exact_sources(self):
        rows = poem.bind(self.notes,self.draft,self.pool)
        self.assertEqual([r[0][1] for r in rows],['甲','甲','乙'])
        self.assertTrue(all(part[0] in part[3] for row in rows for part in row))
        self.assertEqual([p[2] for p in self.pool],['月亮绕过窗台','海浪没有来','小船停在远方'])

    def test_two_long_cuts_can_share_one_line(self):
        self.draft['lines']=[[[0,'月亮绕过'],[2,'停在远方']],[[1,'海浪没有来']]]
        rows = poem.bind(self.notes,self.draft,self.pool)
        self.assertEqual([p[1] for p in rows[1]], ['甲','乙'])

    def test_bad_cuts_never_repaired_by_splitting(self):
        for line in ([[0,'月']], [[0,'月亮']], [[0,'月','亮']], [[0,'月亮窗台']],
                     [[0,'窗台海浪']], [[0,'月亮跳过窗台']],
                     [[-1,'小船停在远方']], [[False,'月亮绕过窗台']], [[0,'月亮绕过'],[0,'绕过窗台']],
                     [[0,'月亮绕过'],[1,'海浪没有来'],[2,'小船停在远方']], ['月','亮']):
            with self.subTest(line=line), self.assertRaises(ValueError):
                poem.bind(self.notes,dict(self.draft,lines=[line,[[2,'小船停在远方']]]),self.pool)

    def test_wrong_number_requires_unique_exact_match(self):
        draft=dict(self.draft,title=[2,'窗台'],lines=[[[2,'月亮绕过窗台']],[[0,'小船停在远方']]])
        rows=poem.bind(self.notes,draft,self.pool)
        self.assertEqual([r[0][1] for r in rows],['甲','甲','乙'])
        extra=dict(self.notes[0],title='丙')
        with self.assertRaisesRegex(ValueError, '唯一出处'):
            poem.bind(self.notes+[extra],draft,self.pool+[(2,0,'月亮绕过窗台')])

    def test_require_multiple_highlights_and_books(self):
        self.draft['lines'][1]=[[1,'海浪没有来']]
        with self.assertRaises(ValueError):
            poem.bind(self.notes,self.draft,self.pool)
        extra=poem.parse_paste('《甲》远方是秋天。\n《甲》窗下有风。')
        notes=self.notes+extra
        self.draft['lines'][1]=[[3,'远方是秋天']]
        with self.assertRaises(ValueError):
            poem.bind(notes,self.draft,sorted(poem.excerpts(notes)))

    def test_title_cannot_be_assembled(self):
        for title in ([0,'月'], [0,'月台'], [[0,'月亮'],[1,'海浪']]):
            with self.assertRaises(ValueError):
                poem.bind(self.notes,dict(self.draft,title=title),self.pool)

    def test_short_input_stops_before_model(self):
        with patch.object(app,'ai') as ai, self.assertRaisesRegex(RuntimeError, '连续短句'):
            app.compose(poem.parse_paste('月。海。\n夜里没有风。'),[])
        ai.assert_not_called()

    def test_no_character_fallback(self):
        bad=dict(self.draft,lines=[[[0,'月']],[[2,'船']]])
        with patch.object(app,'ai',return_value=bad) as ai, self.assertRaises(RuntimeError):
            app.compose(self.notes,[])
        self.assertEqual(ai.call_count,2)

    def test_new_draw_ignores_legacy_queues_and_resumes_valid_draft(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(app,'DATA',Path(tmp)):
            folder=Path(tmp)/'paste'
            poem.prepare(self.notes, folder)
            for name in ('pending.json','rendering.json','drafts.json'):
                app.write(folder/name, {'old':'unused'})
            with patch.object(app,'excerpts',return_value=self.pool), \
                    patch.object(app,'ai',side_effect=[self.draft, RuntimeError('simulated image failure')]):
                with self.assertRaisesRegex(RuntimeError,'simulated'):
                    app.make('paste')
            self.assertTrue((folder/app.PENDING).is_file())
            with patch.object(app,'ai',return_value=app.ROOT/'flap.png') as ai:
                key=app.make('paste')
                self.assertEqual(ai.call_count,1)
                self.assertTrue(ai.call_args.args[1])
            self.assertFalse((folder/app.PENDING).exists())
            card=app.load(folder/('card-'+key+'.json'))
            self.assertEqual(card['rows'][1][0][0],'月亮绕过窗台')
            self.assertTrue((folder/card['arts'][0]).exists())

    def test_repainting_an_old_card_cannot_seed_a_new_poem(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(app,'DATA',Path(tmp)):
            folder=Path(tmp)/'paste'
            poem.prepare(self.notes,folder)
            old=dict(id='saved',rows=[[['月','甲','','月亮']],[['亮','甲','','月亮']],[['船','乙','','小船']]],
                     ids=[],arts=[])
            app.write(folder/'card-saved.json',old)
            scenes=dict(ids=[0,1,2],scenes=['月色','远方','湖面'])
            with patch.object(app,'ai',side_effect=[scenes,app.ROOT/'flap.png']):
                app.make('paste','saved')
            self.assertFalse((folder/app.PENDING).exists())
            self.assertEqual(app.cards('paste')[0]['rows'],old['rows'])

    def test_legacy_words_not_needed_on_import(self):
        with tempfile.TemporaryDirectory() as tmp:
            notes=poem.parse_paste('晾衣绳动了\n天还没亮')
            poem.prepare(notes,tmp)
            self.assertNotIn('words',json.loads((Path(tmp)/'private.json').read_text())[0])
            self.assertEqual(len(poem.excerpts(notes)),2)


if __name__=='__main__':
    unittest.main()
