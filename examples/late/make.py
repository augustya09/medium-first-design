#!/usr/bin/env python3
"""Puts scripts/dots.js into the night market's page, so index.html works on its own. Run it after changing dots.js."""
import pathlib
import re

HERE = pathlib.Path(__file__).resolve().parent
tool = (HERE.parent.parent / "skill" / "medium-first-design" / "scripts" / "dots.js").read_text(encoding="utf-8")
page = HERE / "index.html"
text = re.sub(r"<script>/\* dots\.js, put here by make\.py \*/.*?</script>",
              lambda _: "<script>/* dots.js, put here by make.py */\n" + tool + "</script>", page.read_text(encoding="utf-8"), count=1, flags=re.S)
page.write_text(text, encoding="utf-8")
print(f"{page.name}: {len(text) / 1000:.0f} KB")
