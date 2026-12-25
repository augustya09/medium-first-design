"""One subject, four media. Each uses what only that medium can do. Run: python3 build.py"""
import math
import pathlib

here = pathlib.Path(__file__).parent
FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Besley:wght@500;800&family=Libre+Franklin:wght@400;600&display=swap">'
HEAD = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{}</title>' + FONTS + "<style>*{{margin:0;padding:0;box-sizing:border-box}}h1,h2,b{{font-family:Besley,Georgia,serif;font-weight:800;letter-spacing:-.03em;line-height:.95}}body{{font-family:'Libre Franklin',Arial,sans-serif;color:#17110e}}{}</style></head><body>"
SPRUCE, LACQUER, FELT, COPPER, BRIDGE, KEY = "#dfb468", "#17110e", "#a50f2d", "#7b3312", "#6d431a", "#fbfbf8"


def length(n):
    return 52 * 1.0539 ** (88 - n) if n >= 27 else 1280 + (27 - n) * 28


# ---- Print: a string at its real length. No screen can promise that.
def poster():
    top, end = 8, 8 + 403
    strings = "".join(f'<path d="M{x} {top}V{end}" stroke="{FELT}" stroke-width="1"/>' for x in (222, 231, 240))
    pins = "".join(f'<circle cx="{x}" cy="{y}" r="3.4" fill="{LACQUER}"/>' for x, y in ((222, 6), (231, 6), (240, 6)))
    ruler = "".join(f'<path d="M254 {top + mm}h{7 if mm % 50 == 0 else 3.5}" stroke="{LACQUER}" stroke-width=".35"/>'
                    + (f'<text x="264" y="{top + mm + 1.9}" font-size="5.4" font-family="Libre Franklin">{mm}{" mm" if mm == 0 else ""}</text>' if mm % 50 == 0 else "")
                    for mm in range(0, 401, 10))
    css = f"@page{{size:297mm 420mm;margin:0}}.p{{position:relative;width:297mm;height:420mm;background:{SPRUCE};overflow:hidden;print-color-adjust:exact;-webkit-print-color-adjust:exact}}.p svg{{position:absolute;inset:0;width:100%;height:100%}}h1{{position:absolute;left:18mm;top:60mm;font-size:57mm;line-height:.88;margin-left:-2.5mm}}.say{{position:absolute;left:18mm;top:176mm;width:150mm;font-size:10mm;line-height:1.35}}.facts{{position:absolute;left:18mm;bottom:20mm;width:180mm;font-size:7.4mm;line-height:1.4}}.facts b{{display:block;font-size:17mm;line-height:1;margin-bottom:6mm}}"
    return HEAD.format("Poster: actual size", css) + f'''
<div class="p" data-canvas>
<svg viewBox="0 0 297 420" aria-hidden="true"><path d="M196 {end + 3}L247 {end - 3}" stroke="{BRIDGE}" stroke-width="9"/>{strings}{pins}{ruler}</svg>
<h1>Actual<br>size</h1>
<p class="say">This is the A above middle C, all three strings of it. When one of them slips, you hear it.</p>
<div class="facts"><b>A tuning is $140</b><p>90 minutes at your home, within 40 miles.<br>Call 555-0142, Monday to Friday, 8:00 to 17:00.<br>Halden &amp; Daughter Piano Works, 14 Ropewalk Lane, Kestrel Bay</p></div>
</div></body></html>'''


# ---- Social: one drawing across three slides, so the strings pull you along to the answer.
def carousel():
    wide, scale = 3240, .72
    def x(n):
        return (n - .5) / 88 * wide
    strings, curve = [], []
    for n in range(1, 89):
        y = length(n) * scale
        curve.append(f"{x(n):.0f},{y:.0f}")
        if n == 73:
            strings.append("".join(f'<path d="M{x(n) + d:.0f},0V{y:.0f}" stroke="{FELT}" stroke-width="7"/>' for d in (-13, 0, 13)))
        else:
            strings.append(f'<path d="M{x(n):.0f},0V{y:.0f}" stroke="{COPPER if n < 27 else "#3a2f28"}" stroke-width="{9 - n / 14:.1f}"/>')
    harp = f'<path d="M{" L".join(curve)}" fill="none" stroke="{BRIDGE}" stroke-width="30"/>{"".join(strings)}'
    css = f"body{{display:flex}}.s{{position:relative;flex:none;width:1080px;height:1350px;overflow:hidden;background:{SPRUCE}}}.s svg{{position:absolute;inset:0;width:1080px;height:1350px}}.s h2{{position:absolute;left:90px;right:80px;bottom:110px;font-size:148px}}.s p{{position:absolute;left:90px;right:90px;font-size:46px;line-height:1.35}}.one h2{{background:{LACQUER};color:{KEY};left:0;right:0;bottom:0;padding:70px 90px 100px}}"
    view = lambda i: f'<svg viewBox="{i * 1080} 0 1080 1350" aria-hidden="true">{harp}</svg>'
    return HEAD.format("Carousel: find the flat one", css) + f'''
<section class="s one" data-canvas>{view(0)}<h2>One of these strings is flat</h2></section>
<section class="s" data-canvas>{view(1)}<h2>Not that one. Keep going</h2></section>
<section class="s" data-canvas>{view(2)}<h2 style="bottom:560px">There it is</h2><p style="bottom:150px;font-size:62px">When one string of three slips, the note wobbles. A tuning takes 90 minutes at your home.</p></section>
</body></html>'''


# ---- Slides: the same picture in the same place, and one thing changes on the click.
def slides():
    def wave(others):
        pts = []
        for i in range(0, 1729, 3):
            t = i / 1728 * .62
            y = sum(math.sin(2 * math.pi * f / 8 * t) for f in others) / len(others)  # drawn 8 times slower
            pts.append(f"{96 + i},{690 - 230 * y:.1f}")
        return " ".join(pts)
    css = f"body{{width:1920px}}.d{{position:relative;width:1920px;height:1080px;background:{KEY};overflow:hidden}}.d svg{{position:absolute;inset:0;width:1920px;height:1080px}}.d h2{{position:absolute;left:96px;top:90px;width:1600px;font-size:108px}}.d p{{position:absolute;left:96px;bottom:70px;font-size:34px}}"
    one = lambda title, note, f, colour: f'<section class="d" data-canvas><svg viewBox="0 0 1920 1080" aria-hidden="true"><polyline points="{wave(f)}" fill="none" stroke="{colour}" stroke-width="5"/></svg><h2>{title}</h2><p>{note}</p></section>'
    return HEAD.format("Slides: what a tuner hears", css) + one("In tune, three strings make one steady note", "440, 440 and 440 Hz", (440, 440, 440), LACQUER) \
        + one("Let two slip, and the note starts to pulse", "440, 412 and 424 Hz, further out than a real piano so it shows", (440, 412, 424), FELT) + "</body></html>"


# ---- Email: a person writing, and the reply is the booking. The strings are table cells, so no picture can be blocked.
def email():
    cells = "".join(f'<td width="9" valign="top" style="padding:0 6px 0 0;font-size:0;line-height:0"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="3" height="{max(8, round(length(n) * .1))}" bgcolor="{FELT if n == 49 else (COPPER if n < 27 else "#3a2f28")}" style="font-size:0;line-height:0">&nbsp;</td></tr></table></td>'
                    for n in range(9, 88, 2))
    text = "font-family:Georgia,serif;font-size:18px;line-height:28px;color:#17110e"
    return f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>It has been a year since we tuned your piano</title>
<style>@media(prefers-color-scheme:dark){{.page,.body{{background:#1f1814!important}}.t{{color:#f3ede4!important}}}}@media(max-width:480px){{.side{{padding-left:20px!important;padding-right:20px!important}}}}</style></head>
<body class="page" style="margin:0;background:#fbfbf8"><div style="display:none;max-height:0;overflow:hidden">Reply with a day that suits you, and Marit will be there for 90 minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
<tr><td bgcolor="{SPRUCE}" class="side" style="padding:0 0 24px 24px;background:{SPRUCE};overflow:hidden"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed"><tr>{cells}</tr></table></td></tr>
<tr><td class="body side" style="padding:36px 40px;background:#fbfbf8">
<p class="t" style="margin:0 0 20px;{text}">Dear {{{{first_name}}}},</p>
<p class="t" style="margin:0 0 20px;{text}">It has been a year since we tuned your piano. By now the A in the middle has probably slipped a little. Play it on its own and listen for a slow wobble.</p>
<p class="t" style="margin:0 0 28px;{text}"><strong>Reply with a day that suits you</strong> and I will come to you. It takes about 90 minutes and costs $140.</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="{FELT}" style="background:{FELT}"><a href="mailto:bench@haldenpianos.example?subject=Tuning" style="display:inline-block;padding:14px 26px;font-family:Arial,sans-serif;font-size:16px;line-height:20px;font-weight:bold;color:#ffffff;text-decoration:none">Reply to book a tuning</a></td></tr></table>
<p class="t" style="margin:28px 0 0;{text}">Marit Halden</p>
<p class="t" style="margin:36px 0 0;font-family:Arial,sans-serif;font-size:14px;line-height:21px;color:#55493f">Halden &amp; Daughter Piano Works, 14 Ropewalk Lane, Kestrel Bay. Phone 555-0142.<br>You get one reminder a year because we tuned your piano. <a href="{{{{unsubscribe_url}}}}" class="t" style="color:#55493f">Stop these reminders</a></p>
</td></tr></table></td></tr></table></body></html>'''


for name, make in {"poster": poster, "carousel": carousel, "slides": slides, "email": email}.items():
    (here / f"{name}.html").write_text(make(), encoding="utf-8")
