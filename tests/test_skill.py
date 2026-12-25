"""The skill's text keeps its own promises: files exist, commands work, nothing private slips in."""
import pathlib
import re
import subprocess
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKILL = ROOT / "skill" / "medium-first-design"
TEXTS = {p.relative_to(SKILL).as_posix(): p.read_text(encoding="utf-8") for p in SKILL.rglob("*.md")}
EYE = (SKILL / "scripts" / "eye.py").read_text(encoding="utf-8")


class Skill(unittest.TestCase):
    def test_frontmatter(self):
        head = re.match(r"---\nname: (.+)\ndescription: (.+)\n---\n", TEXTS["SKILL.md"])
        self.assertEqual(head[1], SKILL.name)
        self.assertTrue(head[2].startswith("Use when"))
        self.assertLessEqual(len(head[2]), 1024)

    def test_every_file_it_points_to_exists(self):
        for name, text in TEXTS.items():
            for path in re.findall(r"`((?:references|scripts|media)/[\w./-]+|[\w-]+\.md)`", text):
                if path == "DESIGN.md":  # the user's own file
                    continue
                places = [SKILL / path, SKILL / "references" / path, SKILL / "references" / "media" / path]
                self.assertTrue(any(p.exists() for p in places), f"{name} points to {path}")

    def test_every_medium_file_has_the_same_parts(self):
        for name, text in TEXTS.items():
            if "/media/" in name and not name.endswith("other.md"):
                for part in ("only", "## Numbers", "Signs it belongs somewhere else", "## Prove it", "## Enhancing one"):
                    self.assertIn(part, text, name)

    def test_every_option_it_mentions_is_real(self):
        for name, text in TEXTS.items():
            for flag in set(re.findall(r"(?<![\w-])--[a-z][a-z-]+", text)):
                self.assertIn(f'"{flag}"', EYE, f"{name} mentions {flag}")

    def test_every_medium_it_measures_is_real(self):
        for name, text in TEXTS.items():
            for medium in re.findall(r"--medium ([a-z]+)", text):
                done = subprocess.run([sys.executable, "-c", f"import sys;sys.path.insert(0,{str(SKILL / 'scripts')!r});import eye;eye.MEDIA[{medium!r}]"])
                self.assertEqual(done.returncode, 0, f"{name} measures as {medium}")

    def test_nothing_private(self):
        always = r"[\w.]+@(?!page|media|supports|layer|theme|keyframes|font)[\w-]+\.\w+|/Users/"
        mine = ROOT / ".private-words"  # your own list, one word a line; git ignores it
        words = [re.escape(w) for w in mine.read_text(encoding="utf-8").split("\n") if w.strip()] if mine.exists() else []
        wanted = re.compile("|".join([always] + words), re.I)
        for path in SKILL.rglob("*"):
            if path.is_file() and path.suffix in (".md", ".py", ".js"):
                self.assertIsNone(wanted.search(path.read_text(encoding="utf-8")), path)


if __name__ == "__main__":
    unittest.main()
