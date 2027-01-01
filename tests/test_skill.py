"""The skill's text and its front page keep their own promises: files exist, commands work, nothing private slips in."""
import pathlib
import re
import subprocess
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKILL = ROOT / "skill" / "medium-first-design"
TEXTS = {p.relative_to(SKILL).as_posix(): p.read_text(encoding="utf-8") for p in SKILL.rglob("*.md")}
PROGRAMS = "\n".join((SKILL / "scripts" / n).read_text(encoding="utf-8") for n in ("eye.py", "relief.py", "poster.py", "piece.py"))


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
                self.assertIn(f'"{flag}"', PROGRAMS, f"{name} mentions {flag}")

    def test_every_command_it_mentions_is_real(self):
        used = {(name, c) for name, text in TEXTS.items() for c in re.findall(r"eye\.py ([a-z]+)\b", text)}
        self.assertGreaterEqual({c for _, c in used}, {"look", "measure", "keep", "compare", "try", "same", "boards"}, "nobody would know it's there")
        for name, command in sorted(used):
            self.assertIn(f'add_parser("{command}")', PROGRAMS, f"{name} uses eye.py {command}")

    def test_every_function_it_mentions_is_real(self):
        toolboxes = ["draw.js", "laws.js", "dots.js"]
        code = "; ".join(f"const {n[:-3]} = require({str(SKILL / 'scripts' / n)!r})" for n in toolboxes)
        real = subprocess.run(["node", "-e", code + "; console.log(Object.entries({ draw, laws, dots }).flatMap(([box, tools]) => Object.keys(tools).map(k => box + '.' + k)).join(' '))"],
                              capture_output=True, text=True, check=True).stdout.split()
        used = {(name, f) for name, text in TEXTS.items() for f in re.findall(r"\b((?:draw|laws|dots)\.(?!js\b)[a-zA-Z]+)", text)}
        self.assertGreater(len({f for _, f in used}), 12)
        for name, f in sorted(used):
            self.assertIn(f, real, f"{name} mentions {f}")
        relief = (SKILL / "scripts" / "relief.js").read_text(encoding="utf-8")
        for name, text in TEXTS.items():
            for word in re.findall(r"\br\.([a-z]+)\(", "\n".join(re.findall(r"```js\n(.*?)```", text, re.S))):
                self.assertRegex(relief, rf"(?m)^    {word}\(", f"{name} uses r.{word}()")

    def test_the_printing_guide_lists_everything_a_piece_can_say(self):
        code = (SKILL / "scripts" / "poster.js").read_text(encoding="utf-8")
        body = re.search(r"const piece = async \(o = \{\}\) => \{(.*?)\n  \}\n", code, re.S)[1]
        real = set(re.findall(r"\bo\.(\w+)", body)) - {"shrink"}  # that one is how the small sheet gets made
        guide = TEXTS["references/printed.md"]
        said = set(re.findall(r"`(\w+)`", guide)) | set(re.findall(r'"(\w+)":', guide))
        self.assertGreater(len(real), 18)
        self.assertEqual(real - said, set(), "nobody would know they're there")
        self.assertEqual(set(re.findall(r"^\| `(\w+)`", guide, re.M)) - real, set(), "it promises something a piece can't do")

    def test_the_main_file_leads_to_every_guide(self):
        for path in TEXTS:
            if path != "SKILL.md":
                self.assertIn(path, TEXTS["SKILL.md"], "nobody would find it")

    def test_the_prompt_is_whole(self):
        lines = re.findall(r"^> (\d+)\. \*\*", TEXTS["references/wild.md"], re.M)
        self.assertEqual(lines, [str(n) for n in range(1, 13)])

    def test_the_sample_questions_fit_claudes_question_box(self):
        # its limits: 1 to 4 questions, 2 to 4 choices, headings up to 12 characters, labels of 1 to 5 words
        asked = []
        for line in TEXTS["references/taste.md"].split("\n"):
            question = re.match(r"> \*\*(\d)\. ([^*]+)\.\*\* (.+\?.*)$", line)
            choice = re.match(r"> - ([a-d])\. \*\*([^*]+):\*\* (.+)$", line)
            if question:
                asked.append((question[1], question[2], []))
            elif choice:
                asked[-1][2].append((choice[1], choice[2]))
        self.assertIn(len(asked), (3, 4), "three or four questions, as it promises")
        self.assertEqual([number for number, _, _ in asked], [str(n + 1) for n in range(len(asked))])
        for _, heading, choices in asked:
            self.assertLessEqual(len(heading), 12, heading)
            self.assertIn(len(choices), (2, 3, 4), heading)
            self.assertEqual("".join(letter for letter, _ in choices), "abcd"[:len(choices)], heading)
            self.assertEqual(len({label for _, label in choices}), len(choices), heading)
            for _, label in choices:
                self.assertLessEqual(len(label.split()), 5, label)
                self.assertNotRegex(label.lower(), r"recommended|^other", "the box adds Other, and taste has no right answer")

    def test_the_taste_note_reaches_the_prompt(self):
        note = TEXTS["references/taste.md"].split("## Say what you heard")[1]
        parts = re.findall(r"^> \*\*([^*]+):\*\*", note, re.M)
        self.assertEqual(len(parts), 5)
        slot = re.search(r"^> \*\*Their taste:\*\* \[(.+)\]$", TEXTS["references/wild.md"], re.M)
        self.assertIsNotNone(slot, "the prompt has nowhere to put it")
        for part in parts:
            self.assertIn(part.lower(), slot[1].lower())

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
        for path in [*SKILL.rglob("*"), *(ROOT / "examples").rglob("*"), *(ROOT / "tests").rglob("*.*js"), ROOT / "README.md"]:
            if path.is_file() and path.suffix in (".md", ".py", ".js", ".mjs", ".html", ".json", ".svg"):
                self.assertIsNone(wanted.search(path.read_text(encoding="utf-8")), path)


class NightMarket(unittest.TestCase):
    """The example page is one file, so it carries a copy of dots.js."""
    def test_it_carries_the_dots_js_you_get(self):
        page = (ROOT / "examples" / "late" / "index.html").read_text(encoding="utf-8")
        self.assertIn((SKILL / "scripts" / "dots.js").read_text(encoding="utf-8"), page, "run examples/late/make.py")

    def test_the_front_page_shows_it(self):
        front = (ROOT / "README.md").read_text(encoding="utf-8")
        for file in ("examples/late/index.html", "examples/late/late.webp"):
            self.assertTrue(f"({file})" in front, file)


class FrontPage(unittest.TestCase):
    """The README is the first thing anyone sees, and GitHub hands out its pictures by rules of its own."""
    PAGES = {p: p.read_text(encoding="utf-8") for p in (ROOT / "README.md", ROOT / "examples" / "README.md")}
    TITLE, FILM = re.findall(r"(?s)<picture>.*?</picture>", PAGES[ROOT / "README.md"])

    def shown(self, picture, width, theme="light", fixed=False, still=False):
        """The file a reader gets. fixed: they've chosen a theme in GitHub's settings. Every source that names it is then used at any width, and every source that names the other never is."""
        for media, file in re.findall(r'<source media="([^"]+)" srcset="([^"]+)"', picture):
            names, low, high = (re.search(p, media) for p in (r"color-scheme: (\w+)", r"min-width: (\d+)px", r"max-width: (\d+)px"))
            if names and names[1] != theme or "reduced-motion" in media and not still:
                continue
            if fixed and names or (not low or width >= int(low[1])) and (not high or width <= int(high[1])):
                return file
        return re.search(r'<img src="([^"]+)"', picture)[1]

    def test_everything_it_points_to_is_here(self):
        mine = "https://github.com/augustya09/medium-first-design/raw/main/"
        for page, text in self.PAGES.items():
            links = re.findall(r"\]\(([^)\s]+)\)", text) + re.findall(r'(?:src|srcset|href)="([^"]+)"', text)
            self.assertGreater(len(links), 2)
            for link in links:
                if link.startswith(mine):
                    self.assertTrue((ROOT / link[len(mine):]).is_file(), link)
                elif not link.startswith("https://"):
                    self.assertTrue((page.parent / link).exists(), f"{page.name} points to {link}")

    def test_every_picture_is_described(self):
        for page, text in self.PAGES.items():
            for described in re.findall(r"!\[([^\]]*)\]", text) + [re.search(r'alt="([^"]*)"|$', tag)[1] for tag in re.findall(r"<img [^>]*>", text)]:
                self.assertTrue(described, f"a picture in {page.name} has no words")

    def test_the_title_suits_every_reader(self):
        for width, theme, fixed, wanted in [
                (1200, "light", False, "day"), (1200, "dark", False, "night"),
                (390, "light", False, "day-phone"), (390, "dark", False, "night-phone"),
                (1200, "light", True, "day"), (1200, "dark", True, "night")]:  # the small one, blown up, would be a smear
            self.assertEqual(self.shown(self.TITLE, width, theme, fixed), f"examples/title/title-{wanted}.webp", (width, theme, fixed))

    def test_the_film_stands_still_for_anyone_who_asked(self):
        for width, still, wanted in [(1200, False, "film"), (390, False, "film-phone"), (1200, True, "film-still"), (390, True, "film-still")]:
            self.assertEqual(self.shown(self.FILM, width, still=still), f"examples/samrat-yantra/{wanted}.webp", (width, still))


if __name__ == "__main__":
    unittest.main()
