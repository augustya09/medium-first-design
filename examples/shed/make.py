"""make.py: the cover and the four boards, from nothing but the files in this folder.

  python3 make.py [folder]

It saves the five screens, prints the objects and the phones' shadows, and takes a picture of each board.
"""
import base64
import pathlib
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from pictures import SCRIPTS, take  # noqa: E402
from eye import Browser  # noqa: E402


def keep(folder, names, pictures):
    folder.mkdir(parents=True, exist_ok=True)
    for name, png in zip(names, pictures):
        (folder / f"{name}.png").write_bytes(base64.b64decode(png))


def main():
    out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "boards"
    with Browser() as browser:
        keep(HERE / "screens", ("wall", "ladder", "mine", "lend", "out"), take(browser, HERE / "screens.html", "section", (2150, 910), scale=2))
        for pieces in ("pieces.json", "cover.json"):
            subprocess.run([sys.executable, str(SCRIPTS / "piece.py"), str(HERE / pieces), "--out", str(HERE / "pieces")], check=True)
        keep(out, ("cover", "all", "hold", "home", "lend"), take(browser, HERE / "boards.html", "[data-canvas]", (2800, 1575),
                                                               first="return Promise.all([...document.images].map(i => i.decode()))"))
    print(f"The cover and the four boards are in {out}")


if __name__ == "__main__":
    main()
