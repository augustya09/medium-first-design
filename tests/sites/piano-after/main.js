// Navigation, booking form and click tracking, as before. The tuner is new.
const $ = (id) => document.getElementById(id);

$('navToggle').addEventListener('click', () => {
  const open = $('navLinks').classList.toggle('open');
  $('navToggle').setAttribute('aria-expanded', open);
});
$('navLinks').addEventListener('click', () => {
  $('navLinks').classList.remove('open');
  $('navToggle').setAttribute('aria-expanded', 'false');
});

window.trackLog = [];
document.querySelectorAll('[data-track]').forEach((el) => {
  el.addEventListener('click', () => window.trackLog.push(el.dataset.track));
});

// "Book Regulation" arrives at a form that already says Regulation.
document.querySelectorAll('[data-pick]').forEach((el) => {
  el.addEventListener('click', () => { $('f-service').value = el.dataset.pick; });
});

const form = $('bookingForm');
const statusEl = $('formStatus');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const wrong = [...form.elements].filter((f) => f.willValidate && !f.checkValidity());
  for (const f of form.elements) if (f.name) f.toggleAttribute('aria-invalid', false);
  if (wrong.length) {
    wrong.forEach((f) => f.setAttribute('aria-invalid', 'true'));
    wrong[0].focus();
    statusEl.textContent = 'Please fill in your name, email and the service you need.';
    return;
  }
  // The live site posts to /api/booking; this copy only confirms.
  statusEl.textContent = 'Thank you. We will call you back within one working day.';
  form.reset();
});

// ---- The tuner. Each piano note is three strings. When one slips, they beat against each other: the wobble.
(() => {
  const TRUE_A = 440, FLAT = 5.2; // hertz; about what a neglected piano loses
  const lever = $('lever'), says = $('tunerSays'), hz = $('hz'), key = $('playA'), harp = $('harp');
  const START = says.textContent;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const aStrings = [...harp.querySelectorAll('.a')];
  let audio, out, live = null, lastStrike = 0;

  const slipped = () => FLAT * (1 - lever.value / 100);
  const pitches = () => [TRUE_A, TRUE_A - slipped(), TRUE_A - slipped() * 0.55];

  function strike(freqs, seconds = 3.2) {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      out = audio.createDynamicsCompressor();
      out.connect(audio.destination);
    }
    audio.resume();
    const now = audio.currentTime + 0.005;
    const voices = freqs.map((f) => [1, 2, 3, 4, 5, 6].map((h) => {
      const osc = audio.createOscillator(), gain = audio.createGain();
      const partial = h * Math.sqrt(1 + 0.0007 * h * h); // stiff wire runs slightly sharp
      osc.frequency.value = f * partial;
      const loud = 0.16 / freqs.length / h ** 1.25;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(loud, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds / h ** 0.6);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + seconds);
      return { osc, partial };
    }));
    return voices;
  }

  // Strings that are moving, drawn as one bowed curve each.
  const moving = new Map();
  let frame = 0;
  const rest = new Map([...harp.querySelectorAll('path[data-n]')].map((p) => {
    const [x, , , , , y] = p.getAttribute('d').match(/[\d.]+/g).map(Number);
    return [p, { x, y }];
  }));
  const bend = (p, a) => { const { x, y } = rest.get(p); p.setAttribute('d', `M${x},0 Q${x + a * 2},${y / 2} ${x},${y}`); };
  function draw(now) {
    for (const [p, m] of moving) {
      const t = (now - m.from) / 1000, size = m.size * Math.exp(-t / 0.9);
      m.phase += (now - m.last) / 1000 * m.speed() * Math.PI * 2;
      m.last = now;
      if (size < 0.15) { bend(p, 0); moving.delete(p); } else bend(p, size * Math.cos(m.phase));
    }
    frame = moving.size ? requestAnimationFrame(draw) : 0;
  }
  function pluck(p, size, speed) {
    if (still.matches) return;
    const now = performance.now();
    moving.set(p, { from: now, last: now, phase: 0, size, speed });
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function playA() {
    live = strike(pitches());
    lastStrike = performance.now();
    // Slowed down so you can see it: in tune they swing together, out of tune they drift apart.
    aStrings.forEach((p, i) => pluck(p, 7, () => 5 - (TRUE_A - pitches()[i]) * 0.35));
  }

  function read() {
    const now = pitches()[1], off = now - TRUE_A;
    const near = Math.abs(off) < 0.06;
    hz.textContent = `${near ? '440' : now.toFixed(1)} Hz`;
    $('tuner').classList.toggle('true', near);
    lever.setAttribute('aria-valuetext', near ? '440 hertz, in tune' : `${now.toFixed(1)} hertz, ${off < 0 ? 'flat' : 'sharp'}`);
    says.textContent = near ? 'In tune. Three strings, one sound.' : off > 0 ? 'A little too far. Ease it back.' : START;
    if (live) live.forEach((voice, i) => voice.forEach(({ osc, partial }) => osc.frequency.setTargetAtTime(pitches()[i] * partial, audio.currentTime, 0.03)));
  }

  // A hand on the lever gets a little help finding 440. Arrow keys move one step at a time, so they don't.
  let dragging = false;
  lever.addEventListener('pointerdown', () => { dragging = true; });
  addEventListener('pointerup', () => { dragging = false; });
  addEventListener('pointercancel', () => { dragging = false; });
  lever.addEventListener('input', () => {
    if (dragging && Math.abs(lever.value - 100) <= 3) lever.value = 100;
    if (performance.now() - lastStrike > 1500) playA();
    read();
  });
  key.addEventListener('click', playA);

  // Press the strings and draw across them, as anyone would with the lid open.
  const strings = [...harp.querySelectorAll('path[data-n]')];
  let last = 0;
  const touch = (e) => {
    const n = Math.min(88, Math.max(1, Math.ceil((e.offsetX / harp.clientWidth) * 88)));
    if (n === last) return;
    last = n;
    if (n === 49) { playA(); return; }
    strike([440 * 2 ** ((n - 49) / 12)], 1.8);
    strings.filter((p) => +p.dataset.n === n).forEach((p) => pluck(p, 5, () => 6));
  };
  harp.addEventListener('pointerdown', (e) => { last = 0; touch(e); });
  harp.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') touch(e); });

  for (const el of [key, $('leverBox'), hz]) el.hidden = false;
  read();
})();
