#!/usr/bin/env python3
"""Puts scripts/poster.js, and the recipes part of references/quick.md, into scripts/poster.html.

The page is one file that people open by double-clicking it, so it has to carry its own copy of both.
Run this after changing either of them. The tests say so if you forget.
"""
import pathlib
import re

SKILL = pathlib.Path(__file__).resolve().parents[1] / "skill" / "medium-first-design"


def recipes():
    text = (SKILL / "references" / "quick.md").read_text(encoding="utf-8")
    return re.search(r"^## 2\. The recipes\n(.+?)^## 3\.", text, re.S | re.M)[1].strip()


def filled(page):
    for name, text in (("guide", recipes()), ("engine", (SKILL / "scripts" / "poster.js").read_text(encoding="utf-8").strip())):
        page, found = re.subn(rf'(<script[^>]*id="{name}">).*?(</script>)', lambda m: f"{m[1]}\n{text}\n{m[2]}", page, count=1, flags=re.S)
        assert found and "</script" not in text, name
    return page


if __name__ == "__main__":
    path = SKILL / "scripts" / "poster.html"
    path.write_text(filled(path.read_text(encoding="utf-8")), encoding="utf-8")
    print(f"{path.name}: {path.stat().st_size // 1024} KB")
