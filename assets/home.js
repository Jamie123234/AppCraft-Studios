// AppCraft Studios: homepage behaviour. Header, menu and theme handling live in site.js.
(() => {
    /* ---------- Price ranges ----------
       Low and high for a MEDIUM project, in thousands of US dollars.
       These are placeholders. Put the real figures in, then set RANGES_CONFIRMED to true.
       Until then visitors see "Fixed quote" instead of a range; the figures only show on your own computer. */
    const RANGES_CONFIRMED = false;
    const RANGES = {
        'Website': [3, 6],
        'Integration': [3, 8],
        'Accounting': [6, 15],
        'CRM system': [8, 20],
        'Custom software': [10, 30],
        'Mobile app': [15, 40]
    };
    // Low and high per MONTH, not counting what is paid to Google or Meta for the adverts themselves. Also placeholders.
    const MONTHLY = {
        'SEO': [1, 3],
        'Google & Meta Ads': [1, 3]
    };
    const SIZE_SCALE = { Small: 0.6, Medium: 1, Large: 2.2 };
    const CURRENCIES = { USD: ['$', 1], EUR: ['\u20ac', 0.9], GBP: ['\u00a3', 0.8] }; // approximate rates

    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = id => document.getElementById(id);

    /* ---------- Problem list ---------- */
    const questions = [...document.querySelectorAll('.pain-q')];
    const panelOf = q => $(q.getAttribute('aria-controls'));
    const openPain = target => questions.forEach(q => {
        const on = q === target, panel = panelOf(q);
        q.setAttribute('aria-expanded', on);
        if (on && panel.hidden) { panel.classList.add('opening'); panel.addEventListener('animationend', () => panel.classList.remove('opening'), { once: true }); }
        panel.hidden = !on;
    });
    questions.forEach((q, i) => {
        panelOf(q).hidden = i !== 0;
        q.addEventListener('click', () => {
            const before = q.getBoundingClientRect().top;
            openPain(q.getAttribute('aria-expanded') === 'true' ? null : q);
            // keep the clicked line where it was when a panel above it closes
            window.scrollBy({ top: q.getBoundingClientRect().top - before, behavior: 'instant' });
        });
    });

    /* ---------- Product showcase ----------
       A normal scrolling row: swipe it, use a trackpad, drag it with a mouse, or use the names and arrows. It never moves by itself. */
    const show = $('show'), slides = [...show.querySelectorAll('.slide')], tabs = [...document.querySelectorAll('.show-tabs button')];
    const prev = $('show-prev'), next = $('show-next');
    let current = 0, target = -1, settle = 0;
    const maxLeft = () => show.scrollWidth - show.clientWidth;
    const leftOf = i => Math.min(slides[i].offsetLeft - slides[0].offsetLeft, maxLeft());
    // How far each card is from its resting place at the left; the artwork uses it to slide at its own pace
    const drift = () => slides.forEach((x, i) => x.style.setProperty('--p', Math.max(-1, Math.min(1, (leftOf(i) - show.scrollLeft) / x.offsetWidth)).toFixed(3)));
    const mark = i => {
        current = i;
        tabs.forEach((t, k) => { if (k === i) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); });
        slides.forEach((x, k) => x.classList.toggle('on', k === i));
        prev.disabled = i === 0;
        next.disabled = i === slides.length - 1;
    };
    const go = i => {
        target = Math.max(0, Math.min(slides.length - 1, i));
        mark(target);
        show.scrollTo({ left: leftOf(target), behavior: reduceMotion ? 'instant' : 'smooth' });
    };
    show.addEventListener('scroll', () => {
        if (!reduceMotion) drift();
        clearTimeout(settle);
        settle = setTimeout(() => { target = -1; }, 160);
        if (target >= 0) return; // on the way to a chosen product: keep that one marked
        const x = show.scrollLeft, end = x >= maxLeft() - 2 && leftOf(current) < maxLeft() - 2;
        const near = slides.reduce((best, _, k) => Math.abs(leftOf(k) - x) < Math.abs(leftOf(best) - x) ? k : best, 0);
        const same = Math.abs(leftOf(near) - leftOf(current)) < 2; // wide screens: the last few share one position
        mark(end ? slides.length - 1 : same ? current : near);
    }, { passive: true });
    tabs.forEach((t, i) => t.addEventListener('click', () => go(i)));
    prev.addEventListener('click', () => go(current - 1));
    next.addEventListener('click', () => go(current + 1));
    show.addEventListener('keydown', e => {
        if (e.target !== show || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
        e.preventDefault();
        go(current + (e.key === 'ArrowRight' ? 1 : -1));
    });
    // Drag with a mouse. Touch and trackpads already scroll the row natively.
    let grab = null, dragged = false;
    show.addEventListener('pointerdown', e => { dragged = false; if (e.pointerType === 'mouse' && e.button === 0) grab = { x: e.clientX, left: show.scrollLeft, from: current }; });
    addEventListener('pointermove', e => {
        if (!grab) return;
        const dx = e.clientX - grab.x;
        if (!dragged && Math.abs(dx) > 6) { dragged = true; target = -1; show.classList.add('dragging'); }
        if (dragged) show.scrollLeft = grab.left - dx;
    });
    addEventListener('pointerup', e => {
        if (!grab) return;
        const dx = e.clientX - grab.x, from = grab.from;
        grab = null;
        if (!dragged) return;
        show.classList.remove('dragging');
        const near = slides.reduce((best, _, k) => Math.abs(leftOf(k) - show.scrollLeft) < Math.abs(leftOf(best) - show.scrollLeft) ? k : best, 0);
        go(near === from && Math.abs(dx) > 60 ? from - Math.sign(dx) : near);
    });
    show.addEventListener('dragstart', e => e.preventDefault());
    show.addEventListener('click', e => { if (dragged) { e.preventDefault(); dragged = false; } }, true);
    mark(0);
    if (!reduceMotion) { drift(); addEventListener('resize', drift); }

    /* ---------- Estimate ---------- */
    const local = ['localhost', '127.0.0.1', ''].includes(location.hostname);
    const showRanges = RANGES_CONFIRMED || local;
    const opts = [...document.querySelectorAll('.opt')], sizes = [...$('sizes').children], curs = [...$('curs').children];
    const pressed = b => b.getAttribute('aria-pressed') === 'true';
    const valueOf = group => group.find(pressed).textContent;
    let shown = new Set(opts.filter(pressed).map(o => o.dataset.name)); // lines already on the receipt don't animate in
    const range = ([a, b]) => `${CURRENCIES[valueOf(curs)][0]}${a}k \u2013 ${b}k`;
    const amounts = name => (RANGES[name] || MONTHLY[name]).map(v => {
        const n = v * CURRENCIES[valueOf(curs)][1] * SIZE_SCALE[valueOf(sizes)];
        return n >= 10 ? Math.round(n) : Math.max(0.5, Math.round(n * 2) / 2);
    });
    const totalOf = names => range([0, 1].map(i => names.reduce((sum, n) => sum + amounts(n)[i], 0)).map(n => n >= 10 ? Math.round(n) : n));
    const picked = () => opts.filter(pressed).map(o => o.dataset.name);

    function renderEstimate() {
        const names = picked();
        $('est-lines').replaceChildren(...(names.length ? names : ['Pick something to start']).map(name => {
            const row = document.createElement('div'), left = document.createElement('span'), right = document.createElement('span');
            row.className = 'r-row' + (shown.has(name) ? '' : ' new');
            left.textContent = name;
            right.textContent = !names.length ? '' : showRanges ? range(amounts(name)) + (MONTHLY[name] ? ' /mo' : '') : valueOf(sizes);
            row.append(left, right);
            return row;
        }));
        shown = new Set(names);
        if (showRanges) {
            const once = names.filter(n => RANGES[n]), monthly = names.filter(n => MONTHLY[n]), both = once.length && monthly.length;
            $('est-total').textContent = !names.length ? '\u2013' : totalOf(once.length ? once : monthly) + (once.length ? '' : ' /mo');
            $('est-monthly').hidden = !both;
            $('est-monthly').textContent = both ? `plus ${totalOf(monthly)} a month` : '';
        }
    }
    if (showRanges) {
        $('cur-wrap').hidden = false;
        $('est-label').textContent = 'LIKELY RANGE';
        $('est-intro').textContent = 'Pick what you need and how big it is. You\u2019ll see a likely range now, and a fixed quote after we\u2019ve talked.';
        $('est-note').textContent = (RANGES_CONFIRMED ? '' : 'Sample figures. ') + 'The final price depends on scope.';
    }
    opts.forEach(o => o.addEventListener('click', () => { o.setAttribute('aria-pressed', !pressed(o)); renderEstimate(); }));
    [sizes, curs].forEach(group => group.forEach(b => b.addEventListener('click', () => {
        group.forEach(x => x.setAttribute('aria-pressed', x === b));
        renderEstimate();
    })));
    // "Price a CRM" and friends start the estimate with just that service
    document.querySelectorAll('[data-pick]').forEach(a => a.addEventListener('click', () => {
        opts.forEach(o => o.setAttribute('aria-pressed', o.dataset.name === a.dataset.pick));
        renderEstimate();
    }));
    // so do links from the services page, such as /?service=crm#estimate
    const wanted = new URLSearchParams(location.search).get('service');
    if (opts.some(o => o.dataset.service === wanted)) {
        opts.forEach(o => o.setAttribute('aria-pressed', o.dataset.service === wanted));
        shown = new Set(picked());
    }
    renderEstimate();

    // Hand the estimate to the contact form through sessionStorage, so no details end up in the address bar
    $('estimate-form').addEventListener('submit', e => {
        e.preventDefault();
        const names = picked(), chosen = opts.filter(pressed);
        const lines = [names.length ? `I'd like a quote for: ${names.join(', ')}` : 'I\'d like a quote.', `Project size: ${valueOf(sizes)}`];
        if (RANGES_CONFIRMED && names.length) lines.push(`Range shown on the website: ${[$('est-total').textContent, $('est-monthly').textContent].filter(Boolean).join(', ')} (${valueOf(curs)})`);
        lines.push('', 'About the project: ');
        try {
            sessionStorage.setItem('estimate', JSON.stringify({ service: chosen.length === 1 ? chosen[0].dataset.service : 'project', email: $('est-email').value, body: lines.join('\n') }));
        } catch (err) { /* storage blocked: the contact page simply opens empty */ }
        location.href = $('estimate-form').getAttribute('action');
    });

    /* ---------- Particles ---------- */
    function drawField(x, w, h, cv, o) {
      // same particle system as the live site: free particles that link up, plus the traced logo, both nudged by the pointer
      const day = o.shape && document.documentElement.dataset.theme === 'light', line = day ? '24,96,216' : '72,192,240', dots = day ? ['24,140,230', '24,96,216', '42,63,184'] : ['92,206,250', '72,150,255', '120,140,255'];
      const T = [], mark = o.shape && cv.parentElement.querySelector('[data-mark]');
      if (mark) {
        const R = cv.getBoundingClientRect(), m = mark.getBoundingClientRect(), z = R.width / w || 1, mw = m.width / z, mh = m.height / z, r = Math.min(mw * 0.42, mh * 0.42, 280), k = r / 168, cx = (m.left - R.left) / z + mw * 0.48, cy = (m.top - R.top) / z + mh * 0.48;
        const arc = Array.from({ length: 8 }, (_, i) => { const a = (-135 + i * 135 / 7) * Math.PI / 180; return [-37 + Math.cos(a) * 36, -81 + Math.sin(a) * 36]; });
        for (let q = 0; q < 4; q++) for (const [line2, al, raw] of [[[[-168, 0], [-83, -168], [0, -168]], 0.75], [[[-72, 0], [0, -72]], 0.75], [[[0, -168], [0, -72]], 0.45], [[[-168, 0], [0, -168]], 0.26], [arc, 0.26, 1]]) {
          const c = line2.map(([a, b]) => { for (let i = 0; i < q; i++) [a, b] = [-b, a]; return [cx + a * k, cy + b * k]; }), N = [c[0]];
          for (let i = 1; i < c.length; i++) { const [a0, b0] = c[i - 1], [a1, b1] = c[i], n = raw ? 1 : Math.max(1, Math.round(Math.hypot(a1 - a0, b1 - b0) / 22)); for (let j = 1; j <= n; j++) N.push([a0 + (a1 - a0) * j / n, b0 + (b1 - b0) * j / n]); }
          N.forEach(([a, b], i) => { const t = Math.max(0, Math.min(1, (a - cx + b - cy) / (r * 2.4) + 0.5)); T.push({ x: a, y: b, a: al, join: i > 0, c: day ? `${Math.round(42 - 18 * t)},${Math.round(63 + 105 * t)},${Math.round(184 + 56 * t)}` : `${Math.round(104 - 12 * t)},${Math.round(124 + 92 * t)},255` }); });
        }
      }
      const n = Math.max(24, Math.min(200, Math.round(w * h * o.density))), sp = o.speed;
      const P = Array.from({ length: T.length + (T.length ? Math.round(n * 0.45) : n) }, (_, i) => { const g = T[i]; return { x: g ? g.x + (Math.random() - 0.5) * 260 : Math.random() * w, y: g ? g.y + (Math.random() - 0.5) * 260 : Math.random() * h, vx: (Math.random() - 0.5) * sp, vy: (Math.random() - 0.5) * sp, r: Math.random() * 1.6 + 0.6, z: g ? 0.25 : Math.random(), g, f: Math.random() * 6.28, c: g ? g.c : dots[i % 3] }; });
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) P.forEach((p) => { if (p.g) { p.x = p.g.x; p.y = p.g.y; } });
      const ms = cv.mouse = cv.mouse || { x: -9999, y: -9999 }, L = o.link, L2 = L * L;
      if (!cv.hooked) { cv.hooked = true; const H = cv.parentElement; H.addEventListener('pointermove', (e) => { const R = cv.getBoundingClientRect(), z = R.width / cv.clientWidth || 1; ms.x = (e.clientX - R.left) / z; ms.y = (e.clientY - R.top) / z; }); H.addEventListener('pointerleave', () => { ms.x = ms.y = -9999; }); }
      const lean = { x: 0, y: 0 };
      const step = (t) => {
        for (const p of P) {
          if (p.g) { p.vx = (p.vx + (p.g.x + Math.cos(t * 0.6 + p.f) * 1.8 - p.x) * 0.009) * 0.9; p.vy = (p.vy + (p.g.y + Math.sin(t * 0.8 + p.f) * 1.8 - p.y) * 0.009) * 0.9; }
          else { if (p.x < 0 || p.x > w) p.vx = Math.abs(p.vx) * (p.x < 0 ? 1 : -1); if (p.y < 0 || p.y > h) p.vy = Math.abs(p.vy) * (p.y < 0 ? 1 : -1); if (Math.hypot(p.vx, p.vy) > sp * 1.5) { p.vx *= 0.96; p.vy *= 0.96; } }
          const dx = p.x - ms.x, dy = p.y - ms.y, d2 = dx * dx + dy * dy; if (d2 < 14000) { const f = (14000 - d2) / 14000 * 0.9, d = Math.sqrt(d2) || 1; p.vx += dx / d * f; p.vy += dy / d * f; }
          p.x += p.vx; p.y += p.vy;
        }
      };
      if (T.length) for (let i = 0; i < (cv.made ? 260 : 130); i++) step(0); // already taking shape on the first frame
      cv.made = true;
      return (t) => {
        step(t); x.clearRect(0, 0, w, h);
        // near dots shift more than far ones as the pointer moves, so the field has depth
        const inside = ms.x > -999;
        lean.x += ((inside ? ms.x / w - 0.5 : 0) - lean.x) * 0.05; lean.y += ((inside ? ms.y / h - 0.5 : 0) - lean.y) * 0.05;
        for (const p of P) { p.sx = p.x - lean.x * 70 * p.z; p.sy = p.y - lean.y * 70 * p.z; }
        const seg = (a, b, c, wd) => { x.strokeStyle = c; x.lineWidth = wd; x.beginPath(); x.moveTo(a.sx, a.sy); x.lineTo(b.sx, b.sy); x.stroke(); };
        for (let i = T.length; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const dx = P[i].x - P[j].x, dy = P[i].y - P[j].y, d2 = dx * dx + dy * dy; if (d2 < L2) seg(P[i], P[j], `rgba(${line},${(1 - d2 / L2) * 0.28})`, 0.8); }
        for (let i = 1; i < T.length; i++) if (T[i].join) { const d = Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); if (d < 130) seg(P[i - 1], P[i], `rgba(${T[i].c},${T[i].a * (1 - d / 130)})`, T[i].a > 0.5 ? 1.6 : 1); }
        for (const p of P) {
          if (!p.g && p.z > 0.9 && window.softDot) { window.softDot(x, p.sx, p.sy, 5 + p.r * 5, p.c); continue; } // closest to you, so out of focus
          x.fillStyle = `rgba(${p.c},${p.g ? 0.95 : 0.35 + p.z * 0.35})`; x.beginPath(); x.arc(p.sx, p.sy, p.r, 0, 6.3); x.fill();
        }
      };
    }
    function drawHalo(x, w, h) {
      const r = Math.min((w - 48) * 0.84, 420) / 2, cx = w / 2, cy = h / 2, n = Math.round(Math.max(40, Math.min(90, r * 0.36))), cols = ['92,206,250', '72,150,255', '120,140,255'];
      const P = Array.from({ length: n }, (_, i) => ({ a: i / n * 6.283, off: 10 + Math.random() * 22, wob: Math.random() * 6, sp: (0.1 + Math.random() * 0.07) * (i % 4 ? 1 : -1), s: 0.7 + Math.random() * 1.5, c: cols[i % 3] }));
      return (t) => { x.clearRect(0, 0, w, h); const q = P.map((p) => { const R = r + p.off + Math.sin(t + p.wob) * 6, a = p.a + t * p.sp; return [cx + Math.cos(a) * R, cy + Math.sin(a) * R, p]; });
        q.forEach((a, i) => { for (let j = i + 1; j < q.length; j++) { const d = Math.hypot(a[0] - q[j][0], a[1] - q[j][1]); if (d < 56) { x.strokeStyle = `rgba(72,192,240,${(1 - d / 56) * 0.4})`; x.lineWidth = 0.8; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(q[j][0], q[j][1]); x.stroke(); } } x.fillStyle = `rgba(${a[2].c},0.9)`; x.beginPath(); x.arc(a[0], a[1], a[2].s, 0, 6.3); x.fill(); }); };
    }

    const FIELDS = {
        logo: { shape: true, density: 0.00016, link: 110, speed: 0.25 },
        strip: { density: 0.00007, link: 130, speed: 0.2 },
        founder: { density: 0.00007, link: 120, speed: 0.2 },
        cta: { density: 0.00009, link: 130, speed: 0.3 }
    };
    document.querySelectorAll('canvas[data-field]').forEach(cv => {
        const ctx = cv.getContext('2d'), opt = FIELDS[cv.dataset.field];
        let raf = 0, visible = false, t = 0, draw = () => {};
        const setup = () => {
            const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
            if (!w || !h) return;
            cv.width = w * d; cv.height = h * d;
            ctx.setTransform(d, 0, 0, d, 0, 0);
            draw = opt ? drawField(ctx, w, h, cv, opt) : drawHalo(ctx, w, h);
            draw(t);
        };
        const loop = () => { t += 0.016; draw(t); if (visible && !reduceMotion) raf = requestAnimationFrame(loop); };
        let size = '';
        new ResizeObserver(() => { const now = cv.clientWidth + 'x' + cv.clientHeight; if (now !== size) { size = now; setup(); } }).observe(cv);
        new IntersectionObserver(([e]) => { visible = e.isIntersecting; cancelAnimationFrame(raf); if (visible) loop(); }).observe(cv);
        if (opt && opt.shape) document.addEventListener('themechange', setup);
    });
})();
