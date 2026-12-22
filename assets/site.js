// AppCraft Studios: shared behaviour for the inner pages.
(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Header: slides away while scrolling down, comes back on scroll up, turns light over light sections.
    const header = document.querySelector('header.site');
    let onScroll = () => {};
    if (header) {
        // Which areas are dark depends on the theme: by day the hero is light, by night everything is.
        const zonesFor = () => document.documentElement.dataset.theme === 'light' ? [...document.querySelectorAll('.on-dark:not(.page-hero), footer.site')] : null;
        let darkZones = zonesFor();
        const menu = document.getElementById('mobile-menu');
        let lastY = window.scrollY, ticking = false;
        onScroll = () => {
            ticking = false;
            const y = window.scrollY, mid = header.offsetHeight / 2;
            const menuOpen = !!(menu && menu.classList.contains('open'));
            header.classList.toggle('scrolled', y > 30);
            if (Math.abs(y - lastY) > 6) {
                header.classList.toggle('tucked', y > lastY && y > 160 && !menuOpen);
                lastY = y;
            }
            header.classList.toggle('light', !!darkZones && !menuOpen && !darkZones.some(z => { const r = z.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; }));
        };
        onScroll();
        window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
        header.addEventListener('focusin', () => header.classList.remove('tucked'));
        document.addEventListener('themechange', () => { darkZones = zonesFor(); onScroll(); });
    }

    // Mobile menu
    const toggle = document.getElementById('menu-toggle');
    const menu = document.getElementById('mobile-menu');
    if (toggle && menu) {
        const setMenu = open => {
            menu.classList.toggle('open', open);
            if (open) header.classList.remove('light', 'tucked');
            toggle.setAttribute('aria-expanded', open);
            toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
            if (!open) onScroll();
        };
        toggle.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
        menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
        document.addEventListener('click', e => { if (menu.classList.contains('open') && !header.contains(e.target)) setMenu(false); });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); toggle.focus(); } });
    }

    // Reveal on scroll
    const io = new IntersectionObserver(entries => {
        entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    document.querySelectorAll('.reveal').forEach((el, i) => {
        el.style.transitionDelay = (i % 4) * 70 + 'ms';
        io.observe(el);
    });

    // Auto-growing textareas (capped on small screens)
    document.querySelectorAll('textarea[data-autosize]').forEach(t => {
        const fit = () => {
            t.style.height = 'auto';
            const max = window.innerWidth < 768 ? 280 : Infinity;
            const h = Math.max(140, t.scrollHeight + 2);
            t.style.height = Math.min(h, max) + 'px';
            t.style.overflowX = 'hidden';
            t.style.overflowY = h > max ? 'auto' : 'hidden';
        };
        t.addEventListener('input', fit);
        window.addEventListener('resize', fit);
        fit();
    });

    // Keep the media column close to the videos' 3:4 shape, so their text is never cropped
    const rows = [...document.querySelectorAll('.product:has(.product-tall)')];
    const stackedRows = window.matchMedia('(max-width: 1180px)');
    const fitRows = () => rows.forEach(row => {
        if (stackedRows.matches) { row.style.gridTemplateColumns = ''; return; }
        const copy = row.querySelector('.product-copy'), total = row.clientWidth;
        const mediaFirst = getComputedStyle(row.querySelector('.product-tall')).order === '-1';
        let w = total * 0.45;
        for (let i = 0; i < 6; i++) {
            row.style.gridTemplateColumns = mediaFirst ? `${Math.round(w)}px minmax(0, 1fr)` : `minmax(0, 1fr) ${Math.round(w)}px`;
            const target = Math.min(total * 0.54, Math.max(total * 0.38, copy.offsetHeight * 0.75));
            if (Math.abs(target - w) < 1) break;
            w = target;
        }
    });
    if (rows.length) {
        fitRows();
        window.addEventListener('resize', fitRows);
        if (document.fonts) document.fonts.ready.then(fitRows);
    }

    // Product videos: load and play only while on screen, and stay paused if the visitor paused them
    document.querySelectorAll('.product-tall video').forEach(v => {
        const btn = v.parentElement.querySelector('.media-ctrl'), bar = v.parentElement.querySelector('.media-progress i');
        let userPaused = false;
        const sync = () => {
            btn.classList.toggle('paused', v.paused);
            btn.setAttribute('aria-label', v.paused ? 'Play video' : 'Pause video');
            btn.querySelector('span').textContent = v.paused ? 'Play' : 'Pause';
        };
        v.addEventListener('play', sync);
        v.addEventListener('pause', sync);
        v.addEventListener('timeupdate', () => { if (v.duration) bar.style.width = (v.currentTime / v.duration * 100) + '%'; });
        btn.addEventListener('click', () => { userPaused = !v.paused; if (v.paused) v.play().catch(() => {}); else v.pause(); });
        sync();
        new IntersectionObserver(([e]) => {
            if (!e.isIntersecting) v.pause();
            else if (!reduceMotion && !userPaused) v.play().catch(() => {});
        }, { threshold: 0.35 }).observe(v);
    });

    // Contact form: preselect the service the visitor came from, and keep their name and
    // email in the message (mail apps drop unknown mailto fields)
    const contactForm = document.getElementById('contact-form');
    if (contactForm) {
        const subject = contactForm.elements.subject;
        const wanted = new URLSearchParams(location.search).get('service');
        const match = wanted && [...subject.options].find(op => op.dataset.service === wanted);
        if (match) subject.value = match.value;
        // Details carried over from the homepage estimate
        try {
            const est = JSON.parse(sessionStorage.getItem('estimate'));
            if (est) {
                sessionStorage.removeItem('estimate');
                const op = [...subject.options].find(x => x.dataset.service === est.service);
                if (op) subject.value = op.value;
                contactForm.elements.email.value = est.email || '';
                contactForm.elements.body.value = est.body || '';
                contactForm.elements.body.dispatchEvent(new Event('input'));
            }
        } catch (err) { /* nothing to carry over */ }
        contactForm.addEventListener('submit', e => {
            e.preventDefault();
            const f = contactForm.elements;
            const body = `${f.body.value}\n\n${f.name.value}\n${f.email.value}`;
            location.href = `mailto:support@appcraftstudios.com?subject=${encodeURIComponent(subject.value)}&body=${encodeURIComponent(body)}`;
        });
    }

    // Table of contents: highlight the section in view
    const tocLinks = [...document.querySelectorAll('.toc a[href^="#"]')];
    if (tocLinks.length) {
        const map = new Map(tocLinks.map(a => [a.getAttribute('href').slice(1), a]));
        const spy = new IntersectionObserver(entries => {
            entries.forEach(e => {
                if (!e.isIntersecting) return;
                tocLinks.forEach(a => a.classList.remove('active'));
                const link = map.get(e.target.id);
                if (link) link.classList.add('active');
            });
        }, { rootMargin: '-30% 0px -60% 0px' });
        map.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
    }

    // Particle network (same look as the homepage)
    function particleField(canvas, opts) {
        const ctx = canvas.getContext('2d');
        const o = Object.assign({ density: 0.0001, link: 120, color: '72,192,240', dots: ['92,206,250', '72,150,255', '120,140,255'], mouse: true, speed: 0.25 }, opts);
        const day = () => !!canvas.closest('.page-hero') && document.documentElement.dataset.theme === 'light';
        const pal = () => day() ? { color: '24,96,216', dots: ['24,140,230', '24,96,216', '42,63,184'] } : o;
        let w, h, dpr, pts = [], running = true;
        const mouse = { x: -9999, y: -9999 };

        function resize() {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            const rect = canvas.getBoundingClientRect();
            w = rect.width; h = rect.height;
            canvas.width = w * dpr; canvas.height = h * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const n = Math.max(24, Math.min(180, Math.round(w * h * o.density)));
            pts = Array.from({ length: n }, (_, i) => ({
                x: Math.random() * w, y: Math.random() * h,
                vx: (Math.random() - 0.5) * o.speed, vy: (Math.random() - 0.5) * o.speed,
                r: Math.random() * 1.6 + 0.6,
                c: pal().dots[i % o.dots.length]
            }));
        }

        function frame() {
            if (!running) return;
            ctx.clearRect(0, 0, w, h);
            for (const p of pts) {
                if (p.x < 0 || p.x > w) p.vx *= -1;
                if (p.y < 0 || p.y > h) p.vy *= -1;
                if (o.mouse) {
                    const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
                    if (d2 < 14000) { const f = (14000 - d2) / 14000 * 0.9; const d = Math.sqrt(d2) || 1; p.vx += dx / d * f; p.vy += dy / d * f; }
                    p.vx *= 0.985; p.vy *= 0.985;
                    if (Math.abs(p.vx) < o.speed * 0.3) p.vx += (Math.random() - 0.5) * 0.02;
                    if (Math.abs(p.vy) < o.speed * 0.3) p.vy += (Math.random() - 0.5) * 0.02;
                }
                p.x += p.vx; p.y += p.vy;
            }
            const L2 = o.link * o.link;
            for (let i = 0; i < pts.length; i++) {
                const a = pts[i];
                for (let j = i + 1; j < pts.length; j++) {
                    const b = pts[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
                    if (d2 < L2) {
                        ctx.strokeStyle = `rgba(${pal().color},${(1 - d2 / L2) * 0.28})`;
                        ctx.lineWidth = 0.8;
                        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
                    }
                }
            }
            for (const p of pts) { ctx.fillStyle = `rgba(${p.c},0.6)`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
            requestAnimationFrame(frame);
        }

        const host = canvas.parentElement;
        host.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
        host.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });
        const still = () => { running = true; frame(); running = false; };
        new ResizeObserver(() => { resize(); if (reduceMotion) still(); }).observe(canvas);
        document.addEventListener('themechange', () => { resize(); if (reduceMotion) still(); });
        resize();

        if (reduceMotion) { still(); return; }
        new IntersectionObserver(([e]) => {
            const was = running; running = e.isIntersecting;
            if (running && !was) requestAnimationFrame(frame);
        }).observe(canvas);
        requestAnimationFrame(frame);
    }
    document.querySelectorAll('canvas[data-particles]').forEach(c => {
        const preset = c.dataset.particles;
        particleField(c, preset === 'soft' ? { density: 0.00008, link: 130, speed: 0.2 } : { density: 0.00012, link: 120 });
    });
})();
