// Read by eye.py and run inside the page. Reports facts; eye.py judges them.

const SKIP = 'script,style,noscript,template,title,head,option';

const tag = (el) => {
  const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2) : [];
  return el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + cls.map((c) => `.${c}`).join('');
};
const where = (el) => {
  const up = el.parentElement;
  const own = tag(el);
  return /[.#]/.test(own) || !up || up === document.body ? own : `${tag(up)} > ${own}`;
};
const shown = (el) => {
  if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true, checkOpacity: true, checkVisibilityCSS: true })) return false;
  const r = el.getBoundingClientRect();
  return r.width > 2 && r.height > 2;
};

// ---- colour

const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const colourCache = new Map();
const rgba = (text) => {
  if (!colourCache.has(text)) {
    pen.clearRect(0, 0, 1, 1);
    pen.fillStyle = 'rgba(0,0,0,0)';
    pen.fillStyle = text;
    pen.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
    colourCache.set(text, [r, g, b, a / 255]);
  }
  return colourCache.get(text);
};
const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
const light = ([r, g, b]) => {
  const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => {
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const hsl = ([r, g, b]) => {
  [r, g, b] = [r / 255, g / 255, b / 255];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (!d) return [0, 0, l];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
};
const hex = ([r, g, b]) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const stops = (image) => (image.match(/(?:rgba?|hsla?|oklch|oklab|lch|lab|color|color-mix)\((?:[^()]|\([^()]*\))*\)/g) || []).map(rgba);

// What is painted at one layer: a list of possible colours, or 'image'.
const paintOf = (cs) => {
  const layers = [];
  if (cs.backgroundImage !== 'none' && cs.webkitBackgroundClip !== 'text' && cs.backgroundClip !== 'text') {
    if (cs.backgroundImage.includes('url(')) return 'image';
    const s = stops(cs.backgroundImage);
    if (s.length) layers.push(s);
  }
  const flat = rgba(cs.backgroundColor);
  if (flat[3] > 0 && cs.backgroundClip !== 'text') layers.push([flat]);
  return layers;
};

// Every colour that may sit behind a point under `el`, or null if a picture does.
const backdrop = (el, x, y) => {
  let stack = document.elementsFromPoint(x, y);
  const at = stack.findIndex((e) => e === el || el.contains(e) || e.contains(el));
  if (at < 0) {
    stack = [];
    for (let e = el; e; e = e.parentElement) stack.push(e);
  } else stack = stack.slice(at);
  const layers = [];
  for (const e of stack) {
    if (e !== el && /^(IMG|VIDEO|CANVAS|PICTURE|IFRAME)$/.test(e.tagName)) return null;
    const cs = getComputedStyle(e);
    if (e instanceof SVGGeometryElement) {
      if (e.closest('text')) continue;
      if (cs.fill.startsWith('url(')) return null;
      if (cs.fill !== 'none') {
        const c = rgba(cs.fill).slice();
        c[3] *= +cs.fillOpacity * +cs.opacity;
        if (c[3] > 0) layers.push([c]);
      }
    } else if (!(e instanceof SVGElement)) {
      const box = e.getBoundingClientRect();
      for (const side of ['::after', '::before']) {
        const p = getComputedStyle(e, side);
        if (p.content === 'none' || !/absolute|fixed/.test(p.position)) continue;
        if (parseFloat(p.width) < box.width * 0.8 || parseFloat(p.height) < box.height * 0.8) continue;
        const paint = paintOf(p);
        if (paint === 'image') return null;
        layers.push(...paint);
      }
      const paint = paintOf(cs);
      if (paint === 'image') return null;
      layers.push(...paint);
    }
    const last = layers[layers.length - 1];
    if (last && last.every((c) => c[3] > 0.99)) break;
  }
  let out = [[255, 255, 255, 1]];
  for (const layer of layers.reverse()) {
    out = layer.flatMap((c) => out.map((under) => over(c, under)));
    if (out.length > 24) out = out.filter((_, i) => i % 2 === 0);
  }
  return out;
};

// ---- text

const EMOJI = /\p{Extended_Pictographic}/u;
const LETTER = /[\p{L}\p{N}]/u;
const textNodes = (root = document.body) => {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const out = [];
  while (walk.nextNode()) {
    const n = walk.currentNode;
    if (n.data.trim() && n.parentElement && !n.parentElement.closest(SKIP)) out.push(n);
  }
  return out;
};
const firstFont = (cs) => cs.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
const GENERIC = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-.*|-apple-system|BlinkMacSystemFont|math|emoji)$/i;
const isSerif = (cs) => {
  const list = cs.fontFamily.split(',').map((f) => f.trim().replace(/["']/g, ''));
  if (/georgia|times|garamond|playfair|fraunces|instrument serif|dm serif|lora|merriweather|baskerville|caslon|didot|bodoni|newsreader|cormorant|crimson|libre bask|source serif|noto serif|spectral/i.test(list[0])) return true;
  return list[list.length - 1] === 'serif';
};

function readTexts() {
  const groups = new Map();
  for (const n of textNodes()) {
    const el = n.parentElement;
    if (!shown(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
    if (!rects.length) continue;
    if (!groups.has(el)) groups.set(el, { el, node: n, text: '', rects: [] });
    const g = groups.get(el);
    g.text = `${g.text} ${n.data}`.replace(/\s+/g, ' ').trim();
    g.rects.push(...rects.map((r) => ({ x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height })));
  }
  return [...groups.values()];
}

function describeText({ el, node, text, rects }) {
  const cs = getComputedStyle(el);
  const x = Math.min(...rects.map((r) => r.x)), y = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.w)), bottom = Math.max(...rects.map((r) => r.y + r.h));
  let size = parseFloat(cs.fontSize), ink = cs.webkitTextFillColor || cs.color;
  if (el instanceof SVGElement) {
    const m = el.getScreenCTM && el.getScreenCTM();
    if (m) size *= Math.hypot(m.b, m.d);
    ink = cs.fill;
  }
  const decor = !!el.closest('[aria-hidden="true"],[data-mock]') || !LETTER.test(text);
  const item = {
    text, where: where(el), x, y, w: right - x, h: bottom - y, size, weight: +cs.fontWeight || 400,
    font: firstFont(cs), align: cs.textAlign, decor, contrast: null, overImage: false,
    perLine: 0, ink: null,
  };
  const lines = new Set(rects.map((r) => Math.round(r.y / 4))).size;
  if (text.length > 140 && lines > 1) item.perLine = Math.round(text.length / lines);
  if (decor || el.closest(":disabled,[aria-disabled=true]")) return item; // a control you can't use may be faint
  let inks;
  if (/^url/.test(ink)) return item;
  if (cs.backgroundClip === 'text' || cs.webkitBackgroundClip === 'text') inks = stops(cs.backgroundImage);
  if (!inks || !inks.length) inks = [rgba(ink)];
  item.ink = hex(inks[0]);
  let fade = 1;
  for (let e = el; e; e = e.parentElement) fade *= +getComputedStyle(e).opacity;
  const spot = rects[0];
  scrollTo({ top: spot.y - innerHeight / 2, left: Math.max(0, spot.x - innerWidth / 2), behavior: 'instant' });
  // Sticky and fixed text has moved with the scroll, so ask again where it is.
  const range = document.createRange();
  range.selectNodeContents(node);
  const now = [...range.getClientRects()].find((r) => r.width > 1 && r.height > 1) || range.getBoundingClientRect();
  const behind = backdrop(el, now.left + Math.min(now.width / 2, 40), now.top + now.height / 2);
  if (!behind) item.overImage = true;
  else {
    item.contrast = Math.min(...behind.flatMap((b) => inks.map((c) => {
      const faded = [c[0], c[1], c[2], c[3] * fade];
      return ratio(over(faded, b), b);
    })));
  }
  return item;
}

// A line's box is taller than its letters, so tight headings "overlap" without touching. Measure the letters.
function letters({ el, text, rects }) {
  const cs = getComputedStyle(el);
  if (el instanceof SVGElement) return rects;
  pen.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const m = pen.measureText(text), top = m.fontBoundingBoxAscent - m.actualBoundingBoxAscent;
  return rects.map((r) => ({ ...r, y: r.y + top, h: Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) }));
}

function overlapping(groups) {
  const out = [];
  const flat = groups
    .filter((g) => LETTER.test(g.text) && !g.el.closest('[aria-hidden="true"],[data-mock]'))
    .filter((g) => { for (let e = g.el; e; e = e.parentElement) if (/fixed|sticky/.test(getComputedStyle(e).position)) return false; return true; })
    .slice(0, 500)
    .map((g) => ({ ...g, rects: letters(g) }));
  for (let i = 0; i < flat.length; i++) for (let j = i + 1; j < flat.length; j++) {
    const a = flat[i], b = flat[j];
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const hit = a.rects.some((p) => b.rects.some((q) => {
      const w = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x);
      const h = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y);
      return w > 8 && h > Math.min(p.h, q.h) * 0.4;
    }));
    if (hit) out.push([a.text, b.text]);
  }
  return out;
}

// ---- controls

const nameOf = (el) => {
  const by = (el.getAttribute('aria-labelledby') || '').split(/\s+/).map((id) => id && document.getElementById(id)?.textContent).filter(Boolean).join(' ');
  const inner = [...el.querySelectorAll('img[alt]')].map((i) => i.alt).join(' ') + ' ' + [...el.querySelectorAll('svg title')].map((t) => t.textContent).join(' ');
  return (el.getAttribute('aria-label') || by || `${el.textContent} ${inner}`.trim() || el.value || el.title || '').replace(/\s+/g, ' ').trim();
};
const CONTROLS = 'a[href],button,summary,[role="button"],[role="tab"],[role="link"],input[type="submit"],input[type="button"]';

function readControls() {
  return [...document.querySelectorAll(CONTROLS)].filter(shown).map((el) => {
    const r = el.getBoundingClientRect();
    const around = el.parentElement ? el.parentElement.textContent.replace(el.textContent, '').trim() : '';
    return { where: where(el), name: nameOf(el), w: r.width, h: r.height, inline: getComputedStyle(el).display === 'inline' && around.length > 20 };
  });
}

function readFields() {
  return [...document.querySelectorAll('input,select,textarea')]
    .filter((el) => !/^(hidden|submit|button|reset|image)$/.test(el.type) && shown(el))
    .map((el) => ({
      where: `${el.tagName.toLowerCase()}[name=${el.name || '?'}]`,
      size: parseFloat(getComputedStyle(el).fontSize),
      typed: !/^(range|checkbox|radio|color|file)$/.test(el.type),
      label: !!((el.labels && [...el.labels].some((l) => l.textContent.trim())) || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.title),
    }));
}

function unfocused() {
  const freeze = document.createElement('style');
  freeze.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}';
  document.head.append(freeze);
  const KEYS = ['outlineStyle', 'outlineWidth', 'outlineColor', 'boxShadow', 'borderColor', 'borderWidth', 'backgroundColor', 'backgroundImage', 'color', 'textDecorationLine', 'textDecorationColor', 'textDecorationThickness', 'transform', 'filter', 'opacity', 'stroke', 'fill'];
  const snap = (el) => {
    const read = (e, side) => { const cs = getComputedStyle(e, side); return KEYS.map((k) => (k.startsWith('outline') && cs.outlineStyle === 'none' ? '' : cs[k])).join('|'); };
    const kids = [...el.querySelectorAll('*')].slice(0, 12).map((k) => read(k));
    return [read(el), read(el, '::before'), read(el, '::after'), el.parentElement ? read(el.parentElement) : '', el.nextElementSibling ? read(el.nextElementSibling) : '', ...kids].join('~');
  };
  const out = [], done = new Set();
  for (const el of document.querySelectorAll(`${CONTROLS},input:not([type="hidden"]),select,textarea,[tabindex="0"]`)) {
    if (!shown(el) || el.disabled) continue;
    const kind = tag(el).replace(/#[\w-]+/, '');
    if (done.has(kind) || done.size > 80) continue;
    done.add(kind);
    if (document.activeElement) document.activeElement.blur();
    const before = snap(el);
    el.focus({ preventScroll: true, focusVisible: true });
    if (document.activeElement === el && snap(el) === before) out.push(where(el));
  }
  if (document.activeElement) document.activeElement.blur();
  freeze.remove();
  return out;
}

// ---- using it

const FIELDS = 'input:not([type="hidden"]),select,textarea';
const hand = (el) => getComputedStyle(el).cursor === 'pointer';
const called = (el) => (nameOf(el) || [...(el.labels || [])].map((l) => l.textContent.trim()).join(' ') || tag(el)).slice(0, 48);

// Everything a visitor would try to press: real controls, and anything that turns the pointer into a hand.
const pressables = () => {
  const dialog = document.querySelector(':modal');
  return [...document.querySelectorAll('body *')].filter((el) => {
    if (el.disabled || (dialog && !dialog.contains(el)) || el.closest('[inert],[aria-disabled="true"]') || !shown(el)) return false;
    if (el.matches(`${CONTROLS},${FIELDS}`)) return true;
    return hand(el) && !(el.parentElement && hand(el.parentElement)) && !el.closest(`${CONTROLS},label`) && !el.querySelector(`${CONTROLS},${FIELDS}`);
  });
};

const middle = (el) => {
  const r = [...el.getClientRects()].sort((a, b) => b.width * b.height - a.width * a.height)[0] || el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
};
const inWindow = ([x, y]) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight;

// Whatever would get the press instead: [its name, what's on top of it, the name of that if it can be pressed too]
async function covered(whole) {
  const out = [];
  for (const el of pressables().slice(0, 200)) {
    if (whole && !inWindow(middle(el))) {
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    const at = middle(el);
    if (!inWindow(at) || !shown(el)) continue;
    const top = document.elementFromPoint(...at);
    if (!top || el.contains(top) || [...(el.labels || [])].some((l) => l.contains(top))) continue;
    if (top.contains(el) && getComputedStyle(el).pointerEvents !== 'none') continue; // between two lines, or through a hole in a drawing
    const other = top.closest(`${CONTROLS},${FIELDS},label`);
    out.push([called(el), where(top), other && !other.contains(el) ? called(other) : '']);
  }
  if (whole) scrollTo({ top: 0, behavior: 'instant' });
  return out;
}

const ARROWS = '[role="tablist"],[role="menu"],[role="menubar"],[role="listbox"],[role="radiogroup"],[role="toolbar"],[role="grid"],[role="tree"]';
function remember() {
  window.eyeThings = pressables();
  return window.eyeThings.map((el) => ({ name: called(el), where: where(el), href: el.href || '', arrows: el.type === 'radio' || !!el.closest(ARROWS) }));
}

function focused() {
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return null;
  const same = window.eyeLast === el && el.tagName !== 'IFRAME';
  window.eyeLast = el;
  const seen = [el, ...(el.labels || [])].some((e) => {
    const r = e.getBoundingClientRect();
    return r.width > 2 && r.height > 2 && r.right > 4 && r.bottom > 4 && r.left < innerWidth - 4 && r.top < innerHeight - 4;
  });
  return { n: window.eyeThings.indexOf(el), name: called(el), where: where(el), seen, same };
}

const endless = () => [...new Set(document.getAnimations()
  .filter((a) => a.playState === 'running' && a.effect && a.effect.getTiming().iterations === Infinity && a.effect.getTiming().duration > 1
    && a.timeline instanceof DocumentTimeline && a.effect.target && shown(a.effect.target))
  .map((a) => where(a.effect.target)))];

const hiddenAtLoad = () => [...document.querySelectorAll('body *')].filter((el) => {
  const cs = getComputedStyle(el);
  if (+cs.opacity > 0.05 || cs.display === 'none' || cs.visibility === 'hidden') return false;
  const r = el.getBoundingClientRect();
  return r.top > innerHeight * 0.8 && r.height > 24 && el.textContent.trim().length > 10
    && !(el.parentElement && +getComputedStyle(el.parentElement).opacity < 0.05);
}).length;

// ---- looks that turn up whatever the subject

const WORN = /^(inter|inter tight|roboto|open sans|lato|poppins|montserrat|raleway|nunito|space grotesk|geist|plus jakarta sans|dm sans|manrope|outfit|sora|work sans|figtree|urbanist|lexend|arial|helvetica|helvetica neue|segoe ui|playfair display|instrument serif|system-ui|-apple-system|blinkmacsystemfont|ui-sans-serif|sans-serif)$/i;

function readDefaults(texts, groups) {
  const out = {};
  const all = [...document.querySelectorAll('body *')].filter(shown);
  const style = new Map(all.map((el) => [el, getComputedStyle(el)]));
  const heads = all.filter((el) => /^H[1-4]$/.test(el.tagName) && LETTER.test(el.textContent));

  const worn = heads.map((h) => firstFont(style.get(h))).filter((f) => WORN.test(f));
  if (worn.length && worn.length >= heads.length * 0.6) out['default-font'] = worn[0];

  const violet = all.filter((el) => {
    const image = style.get(el).backgroundImage;
    if (!image.includes('gradient')) return false;
    const s = stops(image).filter((c) => c[3] > 0.3).map(hsl);
    return s.length > 1 && s.every(([h, sat]) => h > 215 && h < 320 && sat > 0.25) && s.some(([h]) => h > 245);
  });
  if (violet.length) out['violet-gradient'] = violet.slice(0, 3).map(tag).join(', ');

  const filled = all.filter((el) => /text/.test(style.get(el).webkitBackgroundClip || '') && style.get(el).backgroundImage.includes('gradient'));
  if (filled.length) out['gradient-text'] = tag(filled[0]);

  const emoji = groups.filter((g) => EMOJI.test(g.text) && !/^[\d#*©®™↔-⇿]+$/u.test(g.text)
    && (!LETTER.test(g.text) || /^\p{Extended_Pictographic}/u.test(g.text)));
  if (emoji.length > 1) out['emoji-icons'] = `${emoji.length} of them`;

  const eyebrows = heads.filter((h) => {
    const p = h.previousElementSibling;
    if (!p || !style.has(p) || /^H\d$/.test(p.tagName)) return false;
    const t = p.textContent.trim(), cs = style.get(p), size = parseFloat(cs.fontSize);
    const caps = cs.textTransform === 'uppercase' || (t === t.toUpperCase() && t !== t.toLowerCase());
    return LETTER.test(t) && !/^\d+$/.test(t) && t.length <= 42 && size <= 17 && size < parseFloat(style.get(h).fontSize) / 1.6
      && (caps || parseFloat(cs.letterSpacing) >= 0.8);
  });
  if (eyebrows.length > 1) out['eyebrow-labels'] = `${eyebrows.length} headings`;

  const cards = all.filter((el) => {
    if (!/grid|flex/.test(style.get(el).display)) return false;
    const kids = [...el.children].filter((k) => style.has(k));
    if (kids.length < 3) return false;
    const like = kids.filter((k) => {
      const cs = style.get(k);
      return k.className === kids[0].className || k.tagName === kids[0].tagName
        ? parseFloat(cs.borderTopLeftRadius) >= 6 && (cs.boxShadow !== 'none' || parseFloat(cs.borderTopWidth) > 0) && k.getBoundingClientRect().height > 90
        : false;
    });
    return like.length >= 3;
  });
  if (cards.length > 1) out['card-grids'] = `${cards.length} rows`;

  const round = all.filter((el) => parseFloat(style.get(el).borderTopLeftRadius) >= 6 && !/%/.test(style.get(el).borderTopLeftRadius));
  if (round.length >= 8) {
    const count = {};
    for (const el of round) count[style.get(el).borderTopLeftRadius] = (count[style.get(el).borderTopLeftRadius] || 0) + 1;
    const [r, n] = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    const kinds = new Set(round.filter((el) => style.get(el).borderTopLeftRadius === r).map((el) => el.tagName));
    if (n >= round.length * 0.8 && kinds.size > 1) out['one-radius'] = `${r} on ${n} boxes`;
  }

  const prose = texts.filter((t) => !t.decor && t.text.length > 12);
  const middle = prose.filter((t) => t.align === 'center');
  if (prose.length > 6 && middle.length > prose.length * 0.55) out.centred = `${Math.round((middle.length / prose.length) * 100)}% of the text`;

  const arrows = [...document.querySelectorAll('a,button')].filter((a) => /[→↗➔➜›»]\s*$/.test(a.textContent.trim()) && LETTER.test(a.textContent));
  if (arrows.length > 1) out['arrow-links'] = `${arrows.length} links`;

  const markers = groups.filter((g) => /^\(?0[1-9][.)/]?$/.test(g.text));
  if (markers.length > 2) out['number-markers'] = markers.slice(0, 3).map((g) => g.text).join(' ');

  const stats = all.filter((el) => {
    const kids = [...el.children].filter((k) => style.has(k));
    if (kids.length < 3 || kids.length > 6) return false;
    return kids.filter((k) => {
      const t = k.textContent.replace(/\s+/g, ' ').trim();
      const big = [k, ...k.querySelectorAll('*')].some((e) => /^[\d$€£₹~<>+]/.test(e.textContent.trim()) && e.textContent.trim().length < 12 && parseFloat(getComputedStyle(e).fontSize) >= 26);
      return big && t.length < 48 && /\p{L}{3}/u.test(t);
    }).length >= 3;
  });
  if (stats.length) out['stat-row'] = tag(stats[0]);

  let lifts = 0;
  for (const sheet of document.styleSheets) {
    let rules = [];
    try { rules = [...sheet.cssRules]; } catch { continue; }
    for (const rule of rules.flatMap((r) => (r.cssRules && !r.selectorText ? [...r.cssRules] : [r]))) {
      if (/:hover/.test(rule.selectorText || '') && /translateY\(-|translate\([^,)]*,\s*-|scale\(1\.|translate:\s*\S+\s+-|scale:\s*1\./.test(rule.cssText)) lifts++;
    }
  }
  if (lifts > 1) out['hover-lift'] = `${lifts} rules`;

  const dots = groups.filter((g) => /\S\s[·•]\s\S/.test(g.text));
  if (dots.length > 2) out['dot-joins'] = `${dots.length} places`;

  const mono = texts.filter((t) => !t.decor && /mono|courier|code/i.test(t.font) && t.size <= 15 && t.text.length < 40);
  if (mono.length > 3) out['mono-labels'] = `${mono.length} labels`;

  const area = innerWidth * innerHeight;
  const ground = [document.body, document.documentElement, ...document.querySelectorAll('body > *,main')]
    .filter((el) => { const r = el.getBoundingClientRect(); return r.width * r.height > area * 0.5 || el === document.body || el === document.documentElement; })
    .map((el) => rgba(getComputedStyle(el).backgroundColor)).find((c) => c[3] > 0.9) || [255, 255, 255, 1];
  const [gh, gs, gl] = hsl(ground);
  const accents = all.flatMap((el) => {
    const cs = style.get(el), r = el.getBoundingClientRect();
    const list = [];
    if (r.width * r.height < area * 0.5) list.push(rgba(cs.backgroundColor));
    if (groups.some((g) => g.el === el)) list.push(rgba(cs.color));
    return list.filter((c) => c[3] > 0.6).map(hsl).filter(([, s, l]) => s > 0.4 && l > 0.25 && l < 0.8);
  });
  if (gl > 0.9 && gl < 0.985 && gh > 25 && gh < 60 && gs > 0.12 && heads.some((h) => isSerif(style.get(h)))
    && accents.some(([h, s]) => h > 6 && h < 30 && s < 0.85)) out['cream-serif-clay'] = hex(ground);
  if (gl < 0.1 && accents.length) {
    const hues = new Set(accents.map(([h]) => Math.round(h / 30)));
    const [h] = accents[0];
    if (hues.size === 1 && ((h > 60 && h < 170) || h < 28 || h > 345)) out['black-one-neon'] = hex(ground);
  }
  return out;
}

// ---- everything for `measure`

function collect() {
  const hit = document.createElement('style');
  hit.textContent = '*,*::before,*::after{pointer-events:auto!important}';
  document.head.append(hit);
  const home = [scrollX, scrollY];
  const groups = readTexts();
  const overlaps = overlapping(groups);
  const texts = groups.map(describeText);
  scrollTo({ left: home[0], top: home[1], behavior: 'instant' });
  hit.remove();

  const wide = [...document.querySelectorAll('body *')].filter((el) => {
    if (!shown(el) || el.getBoundingClientRect().right <= document.documentElement.clientWidth + 1) return false;
    for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).overflowX !== 'visible') return false;
    return true;
  });
  const count = (list) => {
    const m = new Map();
    for (const v of list) m.set(v, (m.get(v) || 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]);
  };
  const real = texts.filter((t) => !t.decor);
  const chars = real.reduce((n, t) => n + t.text.length, 0) || 1;
  const byFont = {};
  for (const t of real) byFont[t.font] = (byFont[t.font] || 0) + t.text.length;
  const boxes = [...document.querySelectorAll('body, body *')].filter(shown);
  const styles = boxes.map((el) => getComputedStyle(el));

  const absent = Object.keys(byFont).filter((name) => {
    if (GENERIC.test(name)) return false;
    if ([...document.fonts].some((f) => f.family.replace(/["']/g, '') === name)) return false;
    const width = (font) => { pen.font = `40px ${font}`; return pen.measureText('mmMWli10@Qg').width; };
    return ['monospace', 'serif'].every((g) => width(`"${name}", ${g}`) === width(g));
  });
  const head = document.body.querySelectorAll('*');
  const layout = {};
  for (const cs of styles) {
    if (/flex|grid/.test(cs.display)) layout['flexbox or grid'] = (layout['flexbox or grid'] || 0) + 1;
    if (/absolute|fixed|sticky/.test(cs.position)) layout.positioning = (layout.positioning || 0) + 1;
  }
  const firstText = textNodes()[0];
  return {
    texts, overlaps, controls: readControls(), fields: readFields(),
    images: [...document.querySelectorAll('img')].filter((i) => i.isConnected).map((i) => ({
      where: `img[${(i.getAttribute('src') || '').slice(0, 60)}]`, hasAlt: i.hasAttribute('alt') || i.getAttribute('role') === 'presentation',
      broken: i.complete && !!i.getAttribute('src') && i.naturalWidth === 0,
    })),
    fontErrors: [...new Set([...document.fonts].filter((f) => f.status === 'error').map((f) => f.family.replace(/["']/g, '')))],
    fontsAbsent: absent,
    scrollWidth: document.documentElement.scrollWidth, wide: wide.slice(-3).map(where),
    spread: real.length ? Math.max(...real.map((t) => t.x + t.w)) - Math.min(...real.map((t) => t.x)) : 0,
    doc: {
      lang: document.documentElement.lang, title: document.title.trim(), viewport: !!document.querySelector('meta[name=viewport]'),
      headings: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(shown).map((h) => +h.tagName[1]),
      scripts: document.querySelectorAll('script:not([type="application/ld+json"])').length,
      sheets: document.querySelectorAll('link[rel="stylesheet"]').length,
      bytes: new Blob([document.documentElement.outerHTML]).size, layout,
      preheader: !!firstText && !shown(firstText.parentElement), elements: head.length,
    },
    defaults: readDefaults(texts, groups),
    facts: {
      fonts: Object.entries(byFont).sort((a, b) => b[1] - a[1]).map(([n, c]) => [n, Math.round((c / chars) * 100)]),
      sizes: count(real.map((t) => Math.round(t.size * 10) / 10)).sort((a, b) => b[0] - a[0]),
      inks: count(real.map((t) => t.ink).filter(Boolean)).slice(0, 8).map(([c]) => c),
      surfaces: count(styles.map((cs) => rgba(cs.backgroundColor)).filter((c) => c[3] > 0.5).map(hex)).slice(0, 8).map(([c]) => c),
      radii: count(styles.map((cs) => cs.borderTopLeftRadius).filter((r) => parseFloat(r) > 0)).slice(0, 6),
      shadows: new Set(styles.map((cs) => cs.boxShadow).filter((s) => s !== 'none')).size,
      gaps: count(styles.flatMap((cs) => [cs.paddingTop, cs.marginTop, cs.rowGap]).filter((v) => parseFloat(v) >= 4 && /px$/.test(v)).map((v) => `${Math.round(parseFloat(v))}`)).slice(0, 10).map(([v]) => v),
      height: document.documentElement.scrollHeight,
    },
  };
}

// ---- everything for `keep`

function inventory() {
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const words = textNodes().map((n) => clean(n.data)).filter((t) => LETTER.test(t));
  const hints = [...document.querySelectorAll('body *')].flatMap((el) => [el.getAttribute('placeholder'), el.getAttribute('alt'), el.getAttribute('aria-label'),
    /^(submit|button)$/.test(el.type) && el.tagName === 'INPUT' ? el.value : null]).map(clean).filter((t) => t && LETTER.test(t));
  const active = [...document.querySelectorAll('a,button,input,select,textarea,form,[role=button],[onclick]')];
  const links = [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')))];
  const meta = { title: clean(document.title) };
  for (const m of document.querySelectorAll('meta[name=description],meta[property^="og:"],meta[name^="twitter:"],meta[name=robots]')) {
    meta[m.getAttribute('name') || m.getAttribute('property')] = clean(m.content);
  }
  const canonical = document.querySelector('link[rel=canonical]');
  if (canonical) meta.canonical = canonical.getAttribute('href');
  const targets = new Set(links.filter((h) => h.startsWith('#') && h.length > 1).map((h) => h.slice(1)));
  return {
    texts: words, hints, links, meta,
    headings: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => `${h.tagName.toLowerCase()} ${clean(h.textContent)}`),
    forms: [...document.forms].map((f) => ({ action: f.getAttribute('action') || '', method: (f.getAttribute('method') || 'get').toLowerCase() })),
    fields: [...document.querySelectorAll('input,select,textarea')].filter((f) => f.name || f.id).map((f) => ({
      name: f.name || `#${f.id}`, type: f.type, required: f.required, form: f.form ? f.form.getAttribute('action') || '' : '',
      value: f.type === 'hidden' || f.type === 'radio' || f.type === 'checkbox' ? f.getAttribute('value') || '' : '',
      options: f.tagName === 'SELECT' ? [...f.options].map((o) => o.value) : [],
    })),
    data: active.flatMap((el) => [...el.attributes].filter((a) => a.name.startsWith('data-') && !/^data-(v|svelte|astro|react|radix|state)\b/.test(a.name)).map((a) => `${a.name}=${a.value}`)),
    anchors: [...document.querySelectorAll('[id]')].map((el) => el.id).filter((id) => targets.has(id)),
    ids: [...document.querySelectorAll('[id]')].map((el) => el.id),
    images: [...new Set([...document.images].map((i) => i.getAttribute('src') || '').filter((s) => s && !s.startsWith('data:')).map((s) => s.split(/[?#]/)[0].split('/').pop()))],
    scripts: [...document.scripts].map((s) => s.src).filter((s) => s && new URL(s).host !== location.host),
  };
}
