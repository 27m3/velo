{
  const $ = q => document.querySelector(q), T = JSON.parse($('#words').textContent);
  // the demonstration: sixteen parts arrive side by side; what has arrived stays when the line is cut
  const row = $('#row'), map = $('#map'), pct = $('#pct'), name = $('#name'), say = $('#say'), cut = $('#cut'), v = $('#v'), menu = $('#menu');
  const N = 16, calm = !document.documentElement.classList.contains('m'), EVERY = calm ? 1000 : 60, STEP = calm ? .05 : .0042;   // with motion turned off it moves on once a second
  let size = 268, kind = '1080p', ext = 'mp4', part = [], speed = [], state = 'run', seen = false, timer = 0;
  const cells = Array.from({ length: N }, (_, i) => { const c = document.createElement('i'), k = i / (N - 1); c.style.setProperty('--c', `rgb(${82 + k * 61},${98 + k * 101},${222 + k * 33})`); map.append(c); return c; });
  const done = () => part.reduce((a, b) => a + b, 0) / N, size1 = m => '\u2066' + (m >= 1000 ? (m / 1024).toFixed(2) + ' GB' : (m < 100 ? m.toFixed(1) : Math.round(m)) + ' MB') + '\u2069';
  function reset(from) { part = cells.map((_, i) => Math.min(1, from * (.55 + .9 * ((i * 7 + 3) % N) / N))); speed = cells.map((_, i) => .7 + .6 * ((i * 5 + 1) % N) / N); }
  function draw() {
    const d = done(); cells.forEach((c, i) => c.style.setProperty('--p', part[i])); name.textContent = ext === 'mp3' ? 'Coast at dawn.mp3' : `Coast at dawn [${kind}].mp4`; pct.textContent = d >= 1 ? '100%' : (d * 100).toFixed(1) + '%'; row.classList.toggle('off', state === 'cut');
    const got = `${size1(size * d)} ${T.of} ${size1(size)}`; say.textContent = state === 'done' ? `${T.done} · ${size1(size)}` : state === 'cut' ? `${T.wait} · ${got}` : `${got} · 16 ${T.conns}`;
    cut.textContent = state === 'done' ? T.again : state === 'cut' ? T.back : T.cut;
  }
  function step() { if (state !== 'run' || !seen) return; part = part.map((p, i) => Math.min(1, p + STEP * speed[i])); if (part.every(p => p >= 1)) state = 'done'; draw(); }
  cut.addEventListener('click', () => { if (state === 'done') { reset(0); state = 'run'; } else state = state === 'cut' ? 'run' : 'cut'; draw(); });
  v.addEventListener('click', () => { menu.hidden = !menu.hidden; v.setAttribute('aria-expanded', String(!menu.hidden)); });
  menu.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; size = +b.dataset.mb; kind = b.dataset.k; ext = b.dataset.x; reset(0); state = 'run'; draw(); });
  new IntersectionObserver(l => { seen = l[0].isIntersecting; clearInterval(timer); if (seen) timer = setInterval(step, EVERY); }, { threshold: .2 }).observe(row);
  reset(.41); draw();
  const copy = $('#copy'); copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText($('#sha').textContent); copy.textContent = T.copied; } catch { getSelection().selectAllChildren($('#sha')); } setTimeout(() => copy.textContent = T.copy, 1800); });
}

// motion on or off: the visitor's own choice comes before the system's wish
{
  const T = JSON.parse(document.querySelector('#words').textContent), on = document.documentElement.classList.contains('m');
  for (const b of document.querySelectorAll('[data-motion]')) {
    const s = b.querySelector('span'); if (s) s.textContent = on ? T.on : T.off;
    b.addEventListener('click', () => {
      const want = b.dataset.motion || (on ? 'off' : 'on'), u = new URL(location.href); u.hash = ''; u.searchParams.delete('motion'); try { localStorage.setItem('velo-motion', want); } catch { u.searchParams.set('motion', want); }
      if ((want === 'on') === on) document.documentElement.classList.remove('ask'); else if (u.href === location.href) location.reload(); else location.replace(u);
    });
  }
  const c = document.querySelector('#clock'); c.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

// the page in motion: every scene is a function of how far the page is scrolled; only transform, opacity and one clip change
if (document.documentElement.classList.contains('m')) {
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], D = document.dir === 'rtl' ? -1 : 1, root = document.documentElement;
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), at = (p, a, b) => cl((p - a) / (b - a)), io = t => t * t * (3 - 2 * t), eo = t => 1 - (1 - t) ** 3, mix = (a, b, t) => a + (b - a) * t;
  const f1 = x => Math.round(x * 100) / 100, put = (e, x, y, z, rx, ry, rz, s, o, near) => { e.style.transform = `${near ? `perspective(${near}px) ` : ''}translate3d(${f1(x)}px,${f1(y)}px,${f1(z)}px) rotateX(${f1(rx)}deg) rotateY(${f1(ry)}deg) rotateZ(${f1(rz)}deg) scale(${Math.round(s * 1e4) / 1e4})`; if (o !== undefined) e.style.opacity = f1(o); };
  const top = e => { let y = 0; for (; e; e = e.offsetParent) y += e.offsetTop; return y; }, left = (e, to) => { let x = 0; for (; e && e !== to; e = e.offsetParent) x += e.offsetLeft; return x; }, down = (e, to) => { let y = 0; for (; e && e !== to; e = e.offsetParent) y += e.offsetTop; return y; };
  let vw = 0, vh = 0, maxY = 0, Y = scrollY, goal = null, pos = Y, mx = 0, my = 0, tx = 0, ty = 0, intro = Y > 200 ? 1 : 0, raf = 0, last = 0, g = 0;

  // 1. the window: its parts float loose, then come in from both sides and lock while the headline leaves
  const words = $$('.lead h1 span'), side = $('.lead>div'), lead = $('.lead'), asm = $('#asm'), whole = $('#asm .win'), plate = $('.plate'), pcs = $$('.pc').map(e => [e, ...e.dataset.k.split(',').map(Number)]); let aw = 0, y0 = 0, pan = 0;
  const open = { el: $('#open'), size() { aw = asm.offsetWidth; pan = Math.max(0, aw + 2 * g - vw); y0 = lead.offsetTop + lead.offsetHeight + vh * .075 - (asm.offsetTop); }, draw(p, _, now) {
    words.forEach((w, i) => { const t = io(at(p, .015 + i * .022, .24 + i * .022)), k = eo(at(intro, i * .06, .5 + i * .06)); put(w, -D * vw * (.22 + .07 * i) * t, (1 - k) * 46, 0, 0, 0, 0, 1, k * (1 - at(t, .2, .9))); });
    const s = io(at(p, .03, .3)), k = eo(at(intro, .3, .9)); put(side, D * vw * .45 * s, (1 - k) * 40, 0, 0, 0, 0, 1, k * (1 - at(s, .2, .9))); lead.style.pointerEvents = s > .4 ? 'none' : '';
    const t = io(at(p, .06, .6)), w = 1 - t, out = io(at(p, .86, 1));
    put(asm, -D * pan * io(at(p, .7, 1)), y0 * w - out * vh * .03, 0, 17 * w - my * 4 * w, (-11 + mx * 7) * w * D, 2.5 * w * D, mix(.9, 1, t) - out * .05);
    plate.style.opacity = f1(mix(.35, 1, t) * at(intro, 0, .5)); whole.style.opacity = f1(at(p, .62, .68));
    pcs.forEach(([e, x, y, z, r], i) => { const k = 1 - io(at(p, .07 + (i % 7) * .015, .46 + i * .012)), n = 1 + 1.6 * (1 - eo(at(intro, i * .025, .6 + i * .025))), h = k * n;
      put(e, D * x / 100 * aw * h + mx * z * .09 * k, y / 100 * aw * .63 * h + Math.sin(now / 1500 + i * 1.7) * 6 * k + my * z * .06 * k, z * k, 0, 0, r * .32 * h * D, 1, at(intro, i * .025, .3 + i * .025)); });
  } };

  // 2. the video plays as you scroll: the boat sails, the clouds drift, the bar follows
  const stage = $('.stage'), L = Object.fromEntries($$('[data-l]').map(e => [e.dataset.l, e])), choice = $$('#menu button'); let rail = 0, unit = 1;
  const film = { el: stage, free: 1, size() { rail = L.knob.parentNode.offsetWidth; unit = Math.max(stage.offsetWidth / 960, stage.offsetHeight / 540); }, draw(v) {
    L.boat.style.transform = `translate(${f1(mix(-46, 96, v) * unit)}px,${f1(Math.sin(v * 16) * 2.5 * unit)}px)`; L.clouds.style.transform = `translateX(${f1(mix(46, -60, v) * unit)}px)`; L.near.style.transform = `translate(${f1(mix(0, -44, v) * unit)}px,${f1(mix(0, 20, v) * unit)}px)`;
    const w = mix(.06, .94, v), s = Math.round(228 * w); L.seen.style.transform = `scaleX(${w.toFixed(4)})`; L.knob.style.transform = `translateX(${f1(w * rail)}px)`; const c = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (L.time.textContent !== c) L.time.textContent = c;
    choice.forEach((b, i) => { const t = eo(at(v, .2 + i * .028, .32 + i * .028)); b.style.transform = `translateX(${f1((1 - t) * 60 * D)}px)`; b.style.opacity = f1(t); });
  } };

  // 3. the window closes into its icon beside the clock
  const mini = $('.mini'), ico = $('.ico'), ring = $('.ico u'), bar = $('.bar'), num = $('.num'), calmT = $$('#tray .txt>*'), pinT = $('#tray .pin'); let dx = 0, dy = 0, cx = 0;
  const tray = { el: $('#tray'), size() { cx = vw / 2 - left(mini, pinT) - mini.offsetWidth / 2; dx = left(ico, pinT) + ico.offsetWidth / 2 - left(mini, pinT) - mini.offsetWidth / 2; dy = down(ico, pinT) + ico.offsetHeight / 2 - down(mini, pinT) - mini.offsetHeight / 2; }, draw(p, pre) {
    const t = io(at(p, .1, .46)), b = Math.sin(Math.PI * at(p, .42, .6)); put(mini, mix(cx, dx, t ** 1.15) + (1 - eo(at(pre, .1, 1))) * vw * .3 * D, dy * t ** 2.1, 0, 34 * Math.sin(Math.PI * t), -18 * (1 - eo(at(pre, .1, 1))) * D, 0, mix(1.12, .03, t), 1 - at(t, .9, 1), 1400);
    put(bar, 0, (1 - eo(at(pre, .55, 1))) * 110, 0, 0, 0, 0, 1); ico.style.transform = `scale(${f1(1 + .55 * b)})`; const q = at(p, .45, .64); ring.style.transform = `scale(${f1(1 + q * 1.7)})`; ring.style.opacity = f1(q > 0 ? 1 - q : 0);
    const n = eo(at(p, .28, .5)); put(num, -D * vw * .3 * (1 - n), 0, 0, 0, 0, 0, 1, n); calmT.forEach((e, i) => { const k = eo(at(p, .38 + i * .06, .6 + i * .06)); put(e, D * vw * .3 * (1 - k), 0, 0, 0, 0, 0, 1, k); });
  } };

  // 4. the rest passes by sideways
  const track = $('.track'), panes = $$('.pane').map(e => ({ e, bits: [...e.querySelectorAll('.bit>*')] })), moreH = $('#more h2'), more = { el: $('#more'), size() { for (const o of panes) { o.w = o.e.offsetWidth; o.x = o.e.offsetLeft; } const z = panes.at(-1); this.go = Math.max(0, D > 0 ? z.x + z.w + g - vw : panes[0].x + panes[0].w + g - vw); this.x0 = 0; }, draw(p, pre) {
    const m = this.go * at(p, .04, .96); put(track, -D * m + (1 - eo(pre)) * vw * .5 * D, 0, 0, 0, 0, 0, 1); put(moreH, (1 - eo(pre)) * vw * .25 * D - D * p * vw * .04, 0, 0, 0, 0, 0, 1);
    for (const o of panes) { const q = cl((o.x + o.w / 2 - D * m + (D < 0 ? this.off : 0) - vw / 2) / vw, -1, 1); put(o.e, 0, Math.abs(q) * 34, -Math.abs(q) * 130, 0, -q * 26, 0, 1, 1, 1200); o.bits.forEach((b, i) => b.style.transform = `translateX(${f1(q * (44 + i * 30))}px)`); }
  } };

  // 5. the light window in the other language is drawn over the dark one
  const over = $('.over'), edge = $('.edge'), wipe = $('.wipe'), lookT = $$('#look .txt>*'), look = { el: $('#look'), size() { this.w = wipe.offsetWidth; }, draw(p, pre) {
    const t = io(at(p, .14, .82)), c = f1((1 - t) * 100), e = io(at(pre, .1, 1)); over.style.clipPath = D > 0 ? `inset(-1px -1px -1px ${c}%)` : `inset(-1px ${c}% -1px -1px)`; edge.style.transform = `translateX(${f1(this.w * (D > 0 ? 1 - t : t))}px)`; edge.style.opacity = f1(Math.min(at(t, 0, .03), 1 - at(t, .97, 1)));
    put(wipe, 0, (1 - e) * vh * .1, 0, 38 * (1 - e), 0, 0, mix(.78, 1, e)); lookT.forEach((x, i) => put(x, (i ? 1 : -1) * D * (1 - eo(at(pre, .35, 1))) * vw * .35, 0, 0, 0, 0, 0, 1, at(pre, .4, .9)));
  } };

  // 6. the two blades of the V meet
  const [vl, vr] = $$('.join .vee svg'), vee = $('.vee'), glow = $('.glow'), joinA = $('.join .act'), join = { el: $('#join'), draw(p, pre) {
    const t = at(pre * .35 + p * .65, .12, .62) ** 1.7, hit = Math.sin(Math.PI * at(p, .42, .62)), up = io(at(p, .56, .86)), k = 1 - t; put(vl, -vw * .8 * k, -vh * .34 * k, 0, 0, 0, -95 * k, 1 + .7 * k); put(vr, vw * .8 * k, vh * .3 * k, 0, 0, 0, 95 * k, 1 + .7 * k);
    vee.style.transform = `translateY(${f1(-vh * .1 * up)}px) scale(${f1((1 + .07 * hit) * mix(1, .74, up))})`; glow.style.opacity = f1(hit * .95 + up * .35); glow.style.transform = `translateY(${f1(-vh * .1 * up)}px) scale(${f1(.6 + .5 * at(p, .42, .7))})`; const a = eo(at(p, .62, .88)); put(joinA, 0, (1 - a) * 80, 0, 0, 0, 0, 1, a); joinA.style.pointerEvents = a < .3 ? 'none' : '';
  } };

  const scenes = [open, film, tray, more, look, join], sky = $$('.sky i');
  const fly = $$('[data-f]').map(e => ({ e, s: { l: -1, r: 1 }[e.dataset.f], d: +(e.dataset.d || 0), big: e.matches('div'), end: !!e.closest('#install') }));
  function measure() {
    vw = root.clientWidth; vh = open.el.firstElementChild.offsetHeight; g = Math.max(vw * .05, 18); more.el.style.height = ''; for (const s of scenes) if (s !== more) s.size?.();
    more.size(); if (D < 0) { const z = panes.at(-1); more.go = Math.max(0, panes[0].x + panes[0].w - z.x + 2 * g - vw); more.off = vw - g - (panes[0].x + panes[0].w); } more.el.style.height = Math.round(vh + more.go * 1.15) + 'px';
    for (const s of scenes) { s.y = top(s.el); s.h = s.el.offsetHeight; s.k = null; } for (const o of fly) { o.y = top(o.e); o.h = o.e.offsetHeight; o.k = null; } maxY = root.scrollHeight - innerHeight; wake();
  }
  function draw(now) {
    for (const s of scenes) {
      const p = s.free ? at(Y + vh, s.y, s.y + s.h + vh) : at(Y, s.y, s.y + s.h - vh), pre = at(Y, s.y - vh, s.y), k = p + ':' + pre; const alive = s === open && p < .6 && (intro < 1 || Y < s.h);
      if (k === s.k && !alive) continue; s.k = k; s.draw(p, pre, now);
    }
    for (const o of fly) {
      const a = o.y + (o.big ? 0 : o.d * .7) + vh * .02, i = eo(at(Y + vh, a, Math.min(a + vh * (o.big ? .46 : .2), maxY + vh))), x = o.y + o.h, q = o.end ? 0 : io(at(Y, x - vh * .3, x - vh * .02)), k = i + ':' + q; if (k === o.k) continue; o.k = k;
      const f = (1 - i) * (o.big ? .5 : .34) + q * (o.big ? .42 : .3); put(o.e, o.s * D * vw * f, 0, 0, 0, o.big ? -o.s * D * (26 * (1 - i) + 20 * q) : 0, 0, 1 - .1 * q, Math.min(at(i, 0, .7), 1 - at(q, .1, 1)), o.big ? 1300 : 0);
    }
    const q = maxY ? Y / maxY : 0, w = q * Math.PI * 2; sky[0].style.transform = `translate3d(${f1(vw * .34 * Math.sin(w * 1.5) + mx * 24)}px,${f1(vh * .3 * (1 - Math.cos(w * 1.5)) + my * 18)}px,0)`; sky[1].style.transform = `translate3d(${f1(-vw * .52 * Math.sin(w) ** 2 - mx * 34)}px,${f1(vh * .7 * q - my * 24)}px,0)`; sky[2].style.transform = `translate3d(${f1(-vw * .6 * Math.sin(w * .9) ** 2 + mx * 30)}px,${f1(-vh * .5 * Math.sin(w * 1.3) ** 2)}px,0)`;
  }

  // the halo that follows the pointer and closes round whatever can be pressed
  let halo = null, H = { x: 0, y: 0, w: 34, h: 34, r: 17 }, px = -99, py = -99, hug = null, rad = 0, press = 1, moving = false;
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    halo = document.createElement('div'); halo.id = 'halo'; halo.setAttribute('aria-hidden', 'true'); document.body.append(halo);
    const over = e => { const b = e.target.closest?.('a,button') || null; if (b === hug) return; hug = b; halo.classList.toggle('hug', !!b); if (b) rad = Math.max(8, parseFloat(getComputedStyle(b).borderTopLeftRadius) || 0); wake(); };
    addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; if (!halo.classList.contains('on')) { H.x = e.clientX; H.y = e.clientY; halo.classList.add('on'); } px = e.clientX; py = e.clientY; tx = px / vw * 2 - 1; ty = py / vh * 2 - 1; const l = e.target.closest?.('.lit'); if (l) { const b = l.getBoundingClientRect(); l.style.setProperty('--x', px - b.left + 'px'); l.style.setProperty('--y', py - b.top + 'px'); } wake(); }, { passive: true });
    addEventListener('pointerover', over, { passive: true }); root.addEventListener('pointerleave', () => { halo.classList.remove('on'); hug = null; tx = ty = 0; wake(); });
    addEventListener('pointerdown', () => { press = .86; wake(); }, { passive: true }); addEventListener('pointerup', () => { press = 1; wake(); }, { passive: true });
    for (const e of $$('.pane,.box,.row')) e.classList.add('lit');
  }
  function follow(dt) {
    let t = { x: px + 5, y: py + 6, w: 34, h: 34, r: 17 }; if (hug?.isConnected) { const b = hug.getBoundingClientRect(), a = 5; t = { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width + a * 2, h: b.height + a * 2, r: rad + a }; } t.w *= press; t.h *= press;
    const k = 1 - Math.exp(-dt / (hug ? 55 : 70)); let far = 0; for (const n in t) { const d = t[n] - H[n]; far = Math.max(far, Math.abs(d)); H[n] += d * k; } moving = far > .15; if (!moving) Object.assign(H, t);
    halo.style.width = f1(H.w) + 'px'; halo.style.height = f1(H.h) + 'px'; halo.style.borderRadius = f1(H.r) + 'px'; halo.style.transform = `translate3d(${f1(H.x - H.w / 2)}px,${f1(H.y - H.h / 2)}px,0)`;
  }

  // a mouse wheel moves in steps: glide between them. Touchpads, keys and the scroll bar keep their own way
  addEventListener('wheel', e => { if (e.ctrlKey || e.shiftKey || e.defaultPrevented || !e.wheelDeltaY || e.wheelDeltaY % 120) return; e.preventDefault(); if (goal === null) pos = scrollY; goal = cl((goal ?? scrollY) + e.deltaY * (e.deltaMode ? 33 : 1), 0, maxY); wake(); }, { passive: false });
  function tick(now) {
    raf = 0; const dt = Math.min(50, now - last || 16); last = now;
    if (halo) follow(dt);
    if (goal !== null) { if (Math.abs(scrollY - pos) > 3) goal = null; else { pos = Math.abs(goal - pos) < .6 ? goal : mix(pos, goal, 1 - Math.exp(-dt / 105)); scrollTo({ top: pos, behavior: 'instant' }); if (pos === goal) goal = null; pos = goal === null ? pos : pos; } }
    const to = goal !== null ? pos : scrollY; Y = Math.abs(to - Y) < .3 ? to : mix(Y, to, 1 - Math.exp(-dt / (goal !== null ? 30 : 70)));
    mx = mix(mx, tx, 1 - Math.exp(-dt / 160)); my = mix(my, ty, 1 - Math.exp(-dt / 160)); if (intro < 1) intro = Math.min(1, intro + dt / 1500);
    draw(now); if (goal !== null || Y !== to || moving || intro < 1 || Math.abs(tx - mx) + Math.abs(ty - my) > .004 || Y < open.h * .4) wake();
  }
  function wake() { if (!raf) raf = requestAnimationFrame(tick); }
  addEventListener('scroll', wake, { passive: true }); let rs = 0; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(measure, 80); }); addEventListener('load', () => { measure(); setTimeout(() => $$('img[loading=lazy]').forEach(i => { i.loading = 'eager'; i.decode?.().catch(() => { }); }), 400); }); measure();   // pictures are ready before their scene comes
}
