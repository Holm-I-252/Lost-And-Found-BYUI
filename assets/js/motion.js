// Motion layer for every FoundIt page: the home page intro, the flashlight on the hero,
// scroll progress, a loading line between pages, magnetic buttons, click ripples,
// headings that rise out of a mask, map pins that drop in, and confetti when a report is sent.
(function () {
    const FoundIt = (window.FoundIt = window.FoundIt || {});
    // Any FoundIt page starts the visit, so the home intro only plays when Home is the first page.
    // (index.html's inline script has already read this flag before this deferred script runs.)
    try {
        sessionStorage.setItem('foundit-intro', '1');
    } catch (e) {}
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

    // ---------- Intro ----------

    // The intro plays by itself in CSS. A click, key press, scroll or touch while the circle is
    // still closed skips ahead; once the circle has started opening it just finishes (0.75 s at most).
    function setUpIntro() {
        const intro = document.querySelector('.intro');
        if (!intro) return;
        const opening =
            document.documentElement.classList.contains('intro-on') &&
            intro.getAnimations &&
            intro.getAnimations().find(animation => animation.animationName === 'intro-open');
        // No intro this time, or it already ended before this deferred script ran
        // (a slow Leaflet download holds DOMContentLoaded back, so its animationend was missed).
        if (!opening || opening.playState === 'finished') {
            intro.remove();
            return;
        }
        const listeners = new AbortController();
        const end = () => {
            listeners.abort();
            intro.remove();
        };
        const skip = () => {
            if (intro.classList.contains('is-skipped')) return;
            if (opening.playState === 'finished') return end();
            // The quick opening starts from a closed circle, so only swap it in while the circle still is.
            if (opening.currentTime >= opening.effect.getTiming().delay) return;
            intro.classList.add('is-skipped');
            // The hero no longer waits for the whole intro (kept for the life of the page).
            document.documentElement.style.setProperty('--hero-base', '0.3s');
        };
        const options = { passive: true, signal: listeners.signal };
        intro.addEventListener('click', skip, options);
        ['keydown', 'wheel', 'touchstart'].forEach(type => window.addEventListener(type, skip, options));
        // Only the opening itself ends the intro (its ::before and children animate too).
        intro.addEventListener('animationend', event => {
            if (event.target === intro && !event.pseudoElement && event.animationName.startsWith('intro-open')) end();
        });
    }

    // ---------- Hero flashlight ----------

    // A soft light follows the mouse over the dark hero and lights up the dot grid.
    function setUpSpotlight() {
        const hero = document.querySelector('.hero');
        if (!hero || reducedMotion || !finePointer) return;
        const spot = document.createElement('div');
        spot.className = 'hero__spot';
        spot.setAttribute('aria-hidden', 'true');
        hero.prepend(spot);

        let frame = 0;
        let x = 0;
        let y = 0;
        hero.addEventListener(
            'pointermove',
            event => {
                const rect = hero.getBoundingClientRect();
                x = event.clientX - rect.left;
                y = event.clientY - rect.top;
                if (frame) return;
                frame = requestAnimationFrame(() => {
                    frame = 0;
                    hero.style.setProperty('--sx', `${x.toFixed(0)}px`);
                    hero.style.setProperty('--sy', `${y.toFixed(0)}px`);
                    hero.classList.add('is-lit');
                });
            },
            { passive: true }
        );
        hero.addEventListener('pointerleave', () => hero.classList.remove('is-lit'));
    }

    // ---------- Scroll progress and the loading line between pages ----------

    function setUpProgress() {
        const bar = document.createElement('div');
        bar.className = 'scroll-progress';
        bar.setAttribute('aria-hidden', 'true');
        document.body.appendChild(bar);

        let frame = 0;
        const update = () => {
            frame = 0;
            const max = document.documentElement.scrollHeight - window.innerHeight;
            bar.style.setProperty('--progress', max > 0 ? (window.scrollY / max).toFixed(4) : '0');
        };
        const request = () => {
            if (!frame) frame = requestAnimationFrame(update);
        };
        window.addEventListener('scroll', request, { passive: true });
        window.addEventListener('resize', request);
        update();

        // Going to another FoundIt page: the line runs while the next page loads.
        document.addEventListener('click', event => {
            const link = event.target.closest && event.target.closest('a[href]');
            if (!link || event.defaultPrevented || event.button !== 0) return;
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            if ((link.target && link.target !== '_self') || link.hasAttribute('download')) return;
            const url = new URL(link.href, window.location.href);
            const samePage = url.pathname === window.location.pathname && url.search === window.location.search;
            if (url.origin !== window.location.origin || samePage) return;
            document.documentElement.classList.add('is-navigating');
        });
        // Coming back with the Back button shows the old page again: stop the line.
        window.addEventListener('pageshow', () => document.documentElement.classList.remove('is-navigating'));
    }

    // ---------- Buttons ----------

    // The big buttons lean a little toward the mouse.
    function setUpMagnets() {
        if (reducedMotion || !finePointer) return;
        const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));
        document.querySelectorAll('.btn--glow, .btn--lg, .cta-band .btn, .btn--light').forEach(button => {
            button.classList.add('magnetic');
            button.addEventListener('pointermove', event => {
                const rect = button.getBoundingClientRect();
                const x = event.clientX - rect.left - rect.width / 2;
                const y = event.clientY - rect.top - rect.height / 2;
                button.style.translate = `${clamp(x * 0.14, 9).toFixed(1)}px ${clamp(y * 0.3, 6).toFixed(1)}px`;
            });
            button.addEventListener('pointerleave', () => {
                button.style.translate = '';
            });
        });
    }

    // A ripple spreads from the spot where a button was pressed.
    function setUpRipples() {
        if (reducedMotion) return;
        const addRipple = (button, clientX, clientY) => {
            if (!button.isConnected) return null;
            const rect = button.getBoundingClientRect();
            const ripple = document.createElement('span');
            ripple.className = 'ripple';
            ripple.style.setProperty('--size', `${(Math.max(rect.width, rect.height) * 2.4).toFixed(0)}px`);
            ripple.style.left = `${(clientX - rect.left).toFixed(0)}px`;
            ripple.style.top = `${(clientY - rect.top).toFixed(0)}px`;
            button.classList.add('has-ripple');
            // First child, so code that changes a button's label (its last child) still finds the label.
            button.prepend(ripple);
            const done = () => ripple.remove();
            ripple.addEventListener('animationend', done);
            // Backup for a button that hides itself right away (the Filters toggle on phones): its
            // ripple never gets to animate, so it would otherwise play when the button shows again.
            setTimeout(done, 800);
            return ripple;
        };

        // A finger may be starting a scroll, so wait a moment before showing the press, as the
        // browser does for :active. A quick tap shows it on release; a scroll (pointercancel) never does.
        const presses = new Map();
        document.addEventListener('pointerdown', event => {
            const button = event.target.closest && event.target.closest('.btn, .icon-btn, .quick-chips a, .chip');
            if (!button) return;
            const { clientX, clientY, pointerId } = event;
            if (event.pointerType === 'mouse') {
                addRipple(button, clientX, clientY);
                return;
            }
            const press = { button, clientX, clientY, ripple: null };
            press.timer = setTimeout(() => {
                press.ripple = addRipple(button, clientX, clientY);
            }, 110);
            presses.set(pointerId, press);
        });
        document.addEventListener('pointerup', event => {
            const press = presses.get(event.pointerId);
            if (!press) return;
            presses.delete(event.pointerId);
            clearTimeout(press.timer);
            if (!press.ripple) addRipple(press.button, press.clientX, press.clientY);
        });
        document.addEventListener('pointercancel', event => {
            const press = presses.get(event.pointerId);
            if (!press) return;
            presses.delete(event.pointerId);
            clearTimeout(press.timer);
            if (press.ripple) press.ripple.remove();
        });
    }

    // ---------- Headings rise out of a mask, word by word ----------

    // Wraps each word of the heading's text in two spans; tags inside the heading stay as they are.
    function maskWords(heading) {
        const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
        const textNodes = [];
        while (walker.nextNode()) textNodes.push(walker.currentNode);
        let index = 0;
        textNodes.forEach(node => {
            const fragment = document.createDocumentFragment();
            node.textContent.split(/(\s+)/).forEach(part => {
                if (!part) return;
                if (/^\s+$/.test(part)) {
                    fragment.append(part);
                    return;
                }
                const outer = document.createElement('span');
                outer.className = 'mask-word';
                const inner = document.createElement('span');
                inner.textContent = part;
                inner.style.setProperty('--w', String(index++));
                outer.append(inner);
                fragment.append(outer);
            });
            node.replaceWith(fragment);
        });
    }

    function setUpHeadings() {
        if (reducedMotion || !('IntersectionObserver' in window)) return;
        const headings = document.querySelectorAll('.section-head h2, .cta-band h2');
        const observer = new IntersectionObserver(
            entries => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add('is-unmasked');
                    observer.unobserve(entry.target);
                });
            },
            { rootMargin: '0px 0px -8% 0px' }
        );
        headings.forEach(heading => {
            maskWords(heading);
            observer.observe(heading);
        });
    }

    // ---------- Map pins drop in when the home map scrolls into view ----------

    // Only the home map: on Browse the map opens because someone asked for it (often only partly
    // on screen) and is redrawn on every filter change, so its pins just appear.
    function setUpMapDrops() {
        if (reducedMotion || !('IntersectionObserver' in window)) return;
        const observer = new IntersectionObserver(
            entries => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add('map-live');
                    observer.unobserve(entry.target);
                });
            },
            { threshold: 0.35 }
        );
        document.querySelectorAll('.map:not(.browse-map)').forEach(map => {
            map.classList.add('map-anim');
            observer.observe(map);
        });
    }

    // ---------- Confetti when a report is sent ----------

    function celebrate(target) {
        if (reducedMotion) return;
        const canvas = document.createElement('canvas');
        canvas.className = 'confetti';
        canvas.setAttribute('aria-hidden', 'true');
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const width = window.innerWidth;
        const height = window.innerHeight;
        canvas.width = width * ratio;
        canvas.height = height * ratio;
        // The drawing works in CSS pixels: without this the canvas is laid out at its bitmap size.
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        document.body.appendChild(canvas);
        const context = canvas.getContext('2d');
        context.scale(ratio, ratio);

        const rect = (target || document.body).getBoundingClientRect();
        const originX = rect.left + rect.width / 2;
        const originY = Math.min(height * 0.6, Math.max(90, rect.top + 60));
        const colors = ['#2BC48A', '#4FE0A6', '#BFD7EA', '#F5A524', '#1BA3C6', '#FFFFFF'];
        const pieces = Array.from({ length: 150 }, () => {
            const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.95;
            const speed = 8 + Math.random() * 10;
            return {
                x: originX,
                y: originY,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: 6 + Math.random() * 6,
                color: colors[Math.floor(Math.random() * colors.length)],
                turn: Math.random() * Math.PI,
                spin: (Math.random() - 0.5) * 0.35,
                round: Math.random() < 0.3
            };
        });

        const start = performance.now();
        let last = start;
        const draw = now => {
            const step = Math.min(3, (now - last) / 16.7); // same speed at 60 or 120 frames a second
            last = now;
            const seconds = (now - start) / 1000;
            context.clearRect(0, 0, width, height);
            context.globalAlpha = Math.max(0, 1 - Math.max(0, seconds - 1.3) / 0.9);
            pieces.forEach(piece => {
                piece.vy += 0.34 * step;
                piece.vx *= Math.pow(0.985, step);
                piece.vy *= Math.pow(0.985, step);
                piece.x += piece.vx * step;
                piece.y += piece.vy * step;
                piece.turn += piece.spin * step;
                context.save();
                context.translate(piece.x, piece.y);
                context.rotate(piece.turn);
                context.fillStyle = piece.color;
                if (piece.round) {
                    context.beginPath();
                    context.arc(0, 0, piece.size / 2.4, 0, Math.PI * 2);
                    context.fill();
                } else {
                    context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
                }
                context.restore();
            });
            if (seconds < 2.2) requestAnimationFrame(draw);
            else canvas.remove();
        };
        requestAnimationFrame(draw);
    }
    FoundIt.celebrate = celebrate;

    // ---------- Start ----------

    document.addEventListener('DOMContentLoaded', () => {
        setUpIntro();
        setUpSpotlight();
        setUpProgress();
        setUpMagnets();
        setUpRipples();
        setUpHeadings();
        setUpMapDrops();
    });
})();
