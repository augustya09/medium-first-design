# Examples

The scenes, pages and commands behind the pictures on [the front page](../README.md). They need Python 3.8 or newer and Chrome, Edge, Brave or Chromium. Run each command from inside this folder.

**`title/`** is the title. `title.js` stands the letters up under a lamp. `make.py` keeps only the shade, then turns that shade into light for dark mode:

```bash
python3 title/make.py
```

**`late/`** is the night market: one page, `index.html`, that works on its own. It's drawn dot by dot with `dots.js`, and everything in it is worked out from how far down the page you are. The market is made up. After changing `dots.js`, put the new one in the page with:

```bash
python3 late/make.py
```

To check it the way Claude does:

```bash
python3 ../skill/medium-first-design/scripts/eye.py try late/index.html --out late-pictures
```

**`pictures.py`** takes the still pictures fresh from the pages they show: the website before and after, the three answers to one question (`taste/how-full.html`), the three quick posters, the tool shed's boards, the night market, and the poster, carousel, slides and email. The piano workshop's pages are in [`tests/sites/`](../tests/sites). It's a made-up business.

```bash
python3 pictures.py
```

**`quick/`** is what Claude wrote for the three bread posters, and that's all it wrote. The bread swap is made up. To draw them:

```bash
python3 ../skill/medium-first-design/scripts/poster.py quick/bread.json --out bread --sheet story,post
```

**`shed/`** is a portfolio page for an app: Shedful, one tool shed for a whole street. The app is made up. `screens.html` is its five screens. `pieces.json` and `cover.json` say which objects to print, and `boards.html` lays the screens over them. To make the cover and the four boards:

```bash
python3 shed/make.py
```

To see them the way people will meet them, in a laptop's window, on a phone, and as a cover among other covers:

```bash
python3 ../skill/medium-first-design/scripts/eye.py boards shed/boards/all.png shed/boards/hold.png shed/boards/home.png shed/boards/lend.png --cover shed/boards/cover.png --page "#0d0b08" --out shed/seen
```

**`laws/`** draws the ten laws in `laws.js` and lights them with one sun:

```bash
python3 ../skill/medium-first-design/scripts/relief.py ../skill/medium-first-design/scripts/laws.js laws/sheet.js --scale 1 --quality .87 --out laws/sheet.jpg
```

**`samrat-yantra/`** is the pictures behind a concept site for the great sundial in Jaipur, seen from straight above. Each file is a scene, and `parts.js` holds what they share: the letters, the instruments, and where the sun is. `one-day.jpg` shows the finished design, which is a Figma file.

```bash
cd samrat-yantra
python3 ../../skill/medium-first-design/scripts/relief.py parts.js day.js --view 0,0,1440,900 --out morning.jpg
python3 ../../skill/medium-first-design/scripts/relief.py parts.js wall.js --each hour=7.5,12,17.25 --out wall-{hour}.jpg
```

The film is the same scene at 92 different times, packed into one file. A shorter one, from inside `samrat-yantra/`:

```bash
python3 ../../skill/medium-first-design/scripts/relief.py parts.js now.js --set x=282.7 --scale 1 --each hour=9,10,11,12,13,14,15,16,17 --out hour-{hour}.jpg
python3 ../../tools/film.py hour-9.jpg hour-1?.jpg --out short.webp --ms 200
```

It's an unofficial concept, not connected to the monument or to anyone who looks after it. The facts come from [Wikipedia](https://en.wikipedia.org/wiki/Jantar_Mantar,_Jaipur) and [jantarmantar.org](https://jantarmantar.org/learn/observatories/instruments/samrat/index.html).
