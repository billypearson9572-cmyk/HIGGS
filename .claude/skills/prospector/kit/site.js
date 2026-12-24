/* Voltara kit: site.js. Behaviour shared by every site, driven by data
   attributes (contracts.md 7.2). No dependencies. The page is complete without
   this file: each feature adds to HTML that already works, and each starts on
   its own, so a fault in one cannot take the others down. */
(() => {
  'use strict';
  const d = document;
  const w = window;
  const root = d.documentElement;
  const cl = root.classList;
  const $ = (s, c) => (c || d).querySelector(s);
  const $$ = (s, c) => [...(c || d).querySelectorAll(s)];
  const on = (el, ev, fn, opt) => el.addEventListener(ev, fn, opt);
  const still = w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in w;

  // The script in <head> gives up after four seconds and shows the page as if
  // there were no script. If it has (or never ran), everything is already on
  // screen and must not be hidden again: from here we only add behaviour.
  const late = !cl.contains('js');
  cl.remove('no-js');
  cl.add('js', 'is-booted');

  let data = {};
  try {
    data = JSON.parse($('#vd-data').textContent) || {};
  } catch (e) {
    /* no data block: every feature below copes with that */
  }

  // fn(el), once, the first time each element comes into view.
  const seen = (els, fn, opts) => {
    const io = new IntersectionObserver((list) => list.forEach((e) => e.isIntersecting && (io.unobserve(e.target), fn(e.target))), opts);
    els.forEach((el) => io.observe(el));
  };

  // fn() now, then at most once a frame while the page scrolls.
  const onScroll = (fn) => {
    let queued = false;
    const run = () => ((queued = false), fn());
    on(w, 'scroll', () => queued || ((queued = true), requestAnimationFrame(run)), { passive: true });
    fn();
  };

  // html.is-ready starts the hero entrance. It waits for the fonts, so the
  // headline does not change face half way through its move, but never long.
  const ready = () => {
    const go = () => cl.add('is-ready');
    if (late || still) return go();
    setTimeout(go, 1200);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(go)));
  };

  const reveal = () => {
    const els = $$('[data-reveal]');
    const show = (el) => el.classList.add('is-in');
    $$('[data-reveal-group]').forEach((g) => $$('[data-reveal]', g).forEach((el, i) => el.style.setProperty('--i', i)));
    els.forEach((el) => {
      const ms = parseInt(el.getAttribute('data-reveal-delay'), 10);
      if (ms) el.style.setProperty('--reveal-delay', ms + 'ms');
    });
    if (late || still || !hasIO) return els.forEach(show);
    seen(els, show, { rootMargin: '0px 0px -8% 0px' });
    on(w, 'beforeprint', () => els.forEach(show));
  };

  const header = () => {
    const h = $('[data-header]');
    if (!h) return;
    const hides = h.getAttribute('data-header') === 'auto-hide';
    let last = w.scrollY;
    on(h, 'focusin', () => h.classList.remove('is-hidden'));
    onScroll(() => {
      const y = w.scrollY;
      h.classList.toggle('is-stuck', y > 8);
      // Never slide away from under someone: near the top, menu open, or tabbing through it.
      if (y < h.offsetHeight * 2 || y < last - 4 || cl.contains('nav-open') || h.contains(d.activeElement)) h.classList.remove('is-hidden');
      else if (hides && y > last + 4) h.classList.add('is-hidden');
      last = y;
    });
  };

  const nav = () => {
    const btns = $$('[data-nav-toggle]');
    const btn = btns[0];
    if (!btn) return;
    const panel = d.getElementById(btn.getAttribute('aria-controls')) || $('[data-nav]');
    const bar = btn.closest('[data-header]') || btn.closest('header');
    const isOpen = () => cl.contains('nav-open');
    const set = (open) => {
      // The panel opens under the header bar wherever that is: the preview banner may sit above it.
      if (open && bar) root.style.setProperty('--nav-top', Math.round(bar.getBoundingClientRect().bottom) + 'px');
      cl.toggle('nav-open', open);
      btns.forEach((b) => b.setAttribute('aria-expanded', open));
    };
    set(false);
    btns.forEach((b) => on(b, 'click', () => set(!isOpen())));
    if (panel) on(panel, 'click', (e) => e.target.closest('a') && set(false));
    on(d, 'keydown', (e) => {
      if (!isOpen()) return;
      if (e.key === 'Escape') (set(false), btn.focus());
      if (e.key !== 'Tab' || !panel) return;
      // Keep the keyboard inside the open menu: its links and the button that closes it.
      const stops = [btn, ...$$('a[href], button, input, select, textarea', panel)]
        .filter((el) => el.offsetParent && !el.disabled)
        .sort((a, b) => (a.compareDocumentPosition(b) & 2 ? 1 : -1));
      const edge = stops[e.shiftKey ? 0 : stops.length - 1];
      const out = !stops.includes(d.activeElement);
      if (out || d.activeElement === edge) (e.preventDefault(), stops[e.shiftKey && !out ? stops.length - 1 : 0].focus());
    });
    // A wider window puts the menu back in the page: do not leave the page locked behind it.
    on(w, 'resize', () => isOpen() && !btn.offsetParent && set(false));
  };

  // "Open now, closes 6pm": always by the clock where the business is,
  // whatever time zone the visitor's device is in.
  const hours = () => {
    const H = data.hours;
    const lines = $$('[data-open-now]');
    const rows = $$('[data-hours-row]');
    const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const KEYS = NAMES.map((n) => n.slice(0, 3).toLowerCase());
    const DAY = 1440;
    const WEEK = 7 * DAY;
    const known = KEYS.map((k) => Boolean(H) && Array.isArray(H[k]));
    if (!known.some(Boolean)) return lines.forEach((el) => el.remove());

    // One flag for every minute of the week, Monday 00:00 first. Late nights
    // that run past midnight, split days and 24 hour days all become the same
    // simple question: is this minute open, and when does that next change?
    const open = new Uint8Array(WEEK);
    const mins = (t) => t.split(':')[0] * 60 + +t.split(':')[1];
    KEYS.forEach((k, i) =>
      (known[i] ? H[k] : []).forEach((r) => {
        const from = mins(r[0]);
        const to = mins(r[1]) + (mins(r[1]) <= from ? DAY : 0); // closes after midnight
        for (let m = from; m < to; m++) open[(i * DAY + m) % WEEK] = 1;
      }),
    );
    const clock = (m) => {
      const h = Math.floor((m % DAY) / 60);
      const mm = m % 60;
      if (!mm && h % 12 === 0) return h ? 'midday' : 'midnight';
      return ((h + 11) % 12) + 1 + (mm ? '.' + String(mm).padStart(2, '0') : '') + (h < 12 ? 'am' : 'pm');
    };
    const dayOf = (m) => Math.floor(m / DAY);
    const name = (m) => ' ' + NAMES[dayOf(m) % 7];
    const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: data.tz || 'Europe/London', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const before = lines.map((el) => el.textContent);

    const update = () => {
      const p = {};
      fmt.formatToParts(new Date()).forEach((x) => (p[x.type] = x.value));
      const today = NAMES.findIndex((n) => n.startsWith(p.weekday));
      const now = today * DAY + (p.hour % 24) * 60 + +p.minute;
      const isOpen = open[now];
      let turn = now + 1; // the minute the answer changes
      while (turn < now + WEEK && open[turn % WEEK] === isOpen) turn++;
      // Promise an opening time only if every day between now and then is known.
      let sure = known[today];
      for (let m = now; sure && m < turn; m += DAY) sure = known[dayOf(m) % 7];
      let text = '';
      if (isOpen) {
        // The day is named only when closing is more than a day off. Midnight belongs to the day it ends.
        text = turn - now >= WEEK ? 'Open 24 hours' : 'Open now, closes ' + clock(turn) + (turn - now > DAY ? name(turn - 1) : '');
      } else if (known[today]) {
        text = sure && turn - now < WEEK ? 'Closed, opens ' + clock(turn) + (dayOf(turn) !== today ? name(turn) : '') : 'Closed now';
      }
      lines.forEach((el, i) => {
        // On a day we know nothing about, keep what the page was built with.
        el.textContent = text || before[i];
        el.classList.toggle('is-open', Boolean(text && isOpen));
        el.classList.toggle('is-closed', Boolean(text && !isOpen));
      });
      rows.forEach((r) => {
        const is = r.getAttribute('data-hours-row') === KEYS[today];
        r.classList.toggle('is-today', is);
        r[is ? 'setAttribute' : 'removeAttribute']('aria-current', 'date');
      });
    };
    update();
    setInterval(update, 30000);
    on(d, 'visibilitychange', update);
  };

  const lightbox = () => {
    const groups = $$('[data-lightbox]');
    // No <dialog>, no lightbox: the links still open the pictures.
    if (!groups.length || !w.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;
    const button = (name, label, path) =>
      `<button type="button" class="lightbox__btn lightbox__btn--${name}" data-lb="${name}" aria-label="${label}"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="${path}"/></svg></button>`;
    let box, img, cap, count, opener;
    let items = [];
    let at = 0;
    let swiped = 0;
    const show = (i) => {
      at = (i + items.length) % items.length;
      const a = items[at];
      const alt = ($('img', a) || {}).alt || '';
      box.classList.add('is-loading');
      img.alt = alt;
      img.src = a.href;
      cap.textContent = a.getAttribute('data-caption') || alt;
      count.textContent = items.length > 1 ? at + 1 + ' / ' + items.length : '';
      if (items.length > 1) new Image().src = items[(at + 1) % items.length].href; // have the next one ready
    };
    const build = () => {
      box = d.createElement('dialog');
      box.className = 'lightbox';
      box.setAttribute('aria-label', 'Photos');
      box.innerHTML =
        button('close', 'Close photos', 'M5 5l14 14M19 5L5 19') +
        button('prev', 'Previous photo', 'M15 4l-8 8 8 8') +
        button('next', 'Next photo', 'M9 4l8 8-8 8') +
        '<figure class="lightbox__figure"><img class="lightbox__img" alt=""><figcaption class="lightbox__bar"><span class="lightbox__count" aria-live="polite"></span><span class="lightbox__caption"></span></figcaption></figure>';
      d.body.appendChild(box);
      img = $('img', box);
      cap = $('.lightbox__caption', box);
      count = $('.lightbox__count', box);
      on(img, 'load', () => box.classList.remove('is-loading'));
      on(box, 'click', (e) => {
        const k = (e.target.closest('[data-lb]') || box).getAttribute('data-lb');
        if (k === 'close') box.close();
        else if (k) show(at + (k === 'next' ? 1 : -1));
        // A click on the dark surround closes, unless it is the tail end of a swipe.
        else if (e.target !== img && !e.target.closest('figcaption') && Date.now() - swiped > 400) box.close();
      });
      on(box, 'keydown', (e) => {
        if (e.key === 'ArrowRight') show(at + 1);
        if (e.key === 'ArrowLeft') show(at - 1);
      });
      let x0 = null;
      on(box, 'pointerdown', (e) => (x0 = e.clientX));
      on(box, 'pointerup', (e) => {
        if (x0 !== null && items.length > 1 && Math.abs(e.clientX - x0) > 50) (swiped = Date.now()), show(at + (e.clientX < x0 ? 1 : -1));
        x0 = null;
      });
      // Escape closes a modal dialog by itself. Either way focus goes back where it came from.
      on(box, 'close', () => (cl.remove('lightbox-open'), opener.focus()));
    };
    groups.forEach((g) =>
      on(g, 'click', (e) => {
        const a = e.target.closest('a[href]');
        // Leave modified clicks alone, so a picture can still be opened in a new tab.
        if (!a || !g.contains(a) || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        if (!box) build();
        items = $$('a[href]', g);
        opener = a;
        $$('[data-lb=prev], [data-lb=next]', box).forEach((b) => (b.hidden = items.length < 2));
        show(items.indexOf(a));
        cl.add('lightbox-open');
        box.showModal();
      }),
    );
  };

  const forms = () => {
    const F = data.form || {};
    // [pattern, message, what to strip before testing]. Keyed by data-validate, else by the input type.
    const RULES = {
      email: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Enter an email address, like name@example.co.uk'],
      phone: [/^(\+?44|0)\d{9,10}$/, 'Enter a UK phone number, like 07700 900123', /[\s().-]/g],
      postcode: [/^[a-z]{1,2}\d[a-z\d]?\s*\d[a-z]{2}$/i, 'Enter a full UK postcode, like LS21 1AA'],
    };
    let uid = 0;
    // Tests one field, shows or clears the message under it, and ties that message to the field for screen readers.
    const check = (f) => {
      const v = f.value.trim();
      const rule = RULES[f.getAttribute('data-validate') || f.type];
      let msg = '';
      if (f.type === 'checkbox' ? !f.checked : !v) msg = f.required ? f.getAttribute('data-error') || 'This is needed' : '';
      else if (rule && !rule[0].test(v.replace(rule[2] || '', ''))) msg = rule[1];
      const id = (f.id = f.id || 'vd-field-' + ++uid) + '-error';
      let note = d.getElementById(id);
      if (msg && !note) {
        note = d.createElement('p');
        note.id = id;
        note.className = 'field-error';
        f.insertAdjacentElement('afterend', note);
        f.setAttribute('aria-describedby', ((f.getAttribute('aria-describedby') || '') + ' ' + id).trim());
      }
      if (note) (note.textContent = msg), (note.hidden = !msg);
      if (msg) f.setAttribute('aria-invalid', 'true');
      else f.removeAttribute('aria-invalid');
      return !msg;
    };
    const send = (form) => {
      const o = {};
      new FormData(form).forEach((v, k) => typeof v === 'string' && v.trim() && (o[k] = v.trim()));
      const subject = 'Website enquiry for ' + (data.business || d.title);
      if (F.provider === 'preview') return Promise.resolve(true); // a concept page: nothing leaves the browser
      if (F.provider === 'mailto' && F.to) {
        const body = Object.keys(o).map((k) => k + ': ' + o[k]).join('\n');
        location.href = 'mailto:' + F.to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
        return Promise.resolve(true);
      }
      const url = F.provider === 'web3forms' ? 'https://api.web3forms.com/submit' : F.provider === 'formspree' && F.key ? 'https://formspree.io/f/' + F.key : '';
      if (!url) return Promise.resolve(false);
      if (F.provider === 'web3forms') Object.assign(o, { access_key: F.key, subject, from_name: data.business });
      const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
      return fetch(url, { method: 'POST', headers, body: JSON.stringify(o) }).then((r) => r.ok, () => false);
    };
    $$('form[data-form]').forEach((form) => {
      const trap = $('[data-hp] input, input[data-hp]', form);
      const next = form.nextElementSibling;
      const ok = $('[data-form-success]', form) || (next && next.matches('[data-form-success]') ? next : null);
      const btn = $('[type=submit], button:not([type])', form) || {};
      let fail = $('[data-form-error]', form);
      const done = (sent) => {
        form.removeAttribute('aria-busy');
        btn.disabled = false;
        if (!sent) {
          if (!fail) {
            fail = form.appendChild(d.createElement('p'));
            fail.className = 'form-error';
            fail.setAttribute('role', 'alert');
          }
          fail.hidden = false;
          fail.textContent = 'Sorry, that did not send. ' + (data.phone ? 'Please call ' + data.phone.display + ' instead.' : 'Please try again.');
          return;
        }
        form.classList.add('is-sent');
        if (!ok) return;
        // On a preview the panel must not claim anything was sent, whatever the template wrote in it.
        if (F.provider === 'preview') {
          ok.textContent = '';
          ok.appendChild(d.createElement('p')).textContent =
            'This is a concept preview, so nothing was sent. On the live site this message goes straight to ' + (data.business || 'the business') + '.';
        }
        if (!form.contains(ok)) form.hidden = true;
        ok.hidden = false;
        ok.tabIndex = -1;
        ok.focus();
      };
      form.noValidate = true; // our own messages, in our own words, instead of the browser's bubbles
      on(form, 'input', (e) => e.target.hasAttribute('aria-invalid') && check(e.target));
      on(form, 'submit', (e) => {
        e.preventDefault();
        const bad = $$('input, select, textarea', form).filter((f) => f !== trap && !f.disabled && !check(f));
        if (bad.length) return bad[0].focus();
        // A bot filled the hidden field: look successful, send nothing.
        if (trap && trap.value) return done(true);
        form.setAttribute('aria-busy', 'true');
        btn.disabled = true;
        send(form).then(done);
      });
    });
  };

  const pay = () =>
    on(d, 'click', (e) => {
      const el = e.target.closest('[data-pay]');
      if (!el) return;
      e.preventDefault();
      const id = el.getAttribute('data-pay');
      const link = ((data.pay || {}).links || []).find((l) => l && l.url && (!id || l.id === id));
      if (link) return (location.href = link.url);
      const toContact = () => {
        const c = d.getElementById('contact');
        if (c) c.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
      };
      if (!data.preview) return toContact();
      // Nothing to pay on a preview. The owner layer explains the button; if
      // nothing answers, the enquiry form is the next best place.
      const ev = new CustomEvent('vd:demo', { bubbles: true, cancelable: true, detail: { kind: 'pay', label: el.textContent.trim() } });
      if (el.dispatchEvent(ev) && !ev.detail.handled) setTimeout(() => $('dialog[open]') || toContact(), 60);
    });

  const count = () => {
    // Without motion the number in the page is already the right one.
    if (late || still || !hasIO) return;
    seen(
      $$('[data-count]'),
      (el) => {
        const raw = el.getAttribute('data-count');
        const end = parseFloat(raw);
        const places = (raw.split('.')[1] || '').length;
        const final = el.textContent;
        const fmt = final.includes(',') ? { minimumFractionDigits: places, maximumFractionDigits: places } : null;
        let t0 = 0;
        const step = (t) => {
          t0 = t0 || t;
          const p = Math.min(1, (t - t0) / 800);
          const v = end * (1 - Math.pow(1 - p, 3));
          // The last frame puts back exactly what the page said.
          el.textContent = p === 1 ? final : fmt ? v.toLocaleString('en-GB', fmt) : v.toFixed(places);
          if (p < 1) requestAnimationFrame(step);
        };
        if (!isNaN(end)) requestAnimationFrame(step);
      },
      { threshold: 0.6 },
    );
  };

  const accordion = () => {
    const slide = (body, from, to, then) => {
      if (still || !body.animate) return then && then();
      body.style.overflow = 'hidden';
      const a = body.animate({ height: [from + 'px', to + 'px'] }, { duration: 260, easing: 'cubic-bezier(.2,.7,.2,1)' });
      a.onfinish = a.oncancel = () => ((body.style.overflow = ''), then && then());
    };
    $$('[data-accordion]').forEach((group) => {
      const items = $$('details', group).map((det) => {
        const sum = $('summary', det);
        if (!sum) return { det, shut: () => (det.open = false) };
        // One box around the answer, so there is a single height to animate.
        let body = sum.nextElementSibling;
        if (!body || det.children.length > 2) {
          body = d.createElement('div');
          [...det.childNodes].forEach((n) => n !== sum && body.appendChild(n));
          det.appendChild(body);
        }
        const shut = () => slide(body, body.offsetHeight, 0, () => (det.open = false));
        on(sum, 'click', (e) => {
          e.preventDefault();
          if (det.open) return shut();
          items.forEach((o) => o.det !== det && o.det.open && o.shut()); // one open at a time
          det.open = true;
          slide(body, 0, body.offsetHeight);
        });
        return { det, shut };
      });
    });
    on(w, 'beforeprint', () => $$('details').forEach((x) => (x.open = true)));
  };

  const marquee = () => {
    if (late || still) return; // stays a wrapped, readable list
    $$('[data-marquee]').forEach((el) => {
      const set = [...el.children];
      const copy = () =>
        set.map((c) => {
          const k = el.appendChild(c.cloneNode(true));
          k.setAttribute('aria-hidden', 'true'); // the copies are for the eye only
          $$('a, button', k).forEach((x) => (x.tabIndex = -1));
          return k;
        });
      if (!set.length) return;
      el.classList.add('is-rolling');
      const first = copy();
      const one = first[0].offsetLeft - set[0].offsetLeft; // the width of one set, gaps included
      if (one <= 0) {
        // Not laid out (hidden, or no width yet): leave it as the plain list it was.
        first.forEach((k) => k.remove());
        return el.classList.remove('is-rolling');
      }
      for (let n = Math.ceil(Math.max(el.clientWidth, screen.width) / one); n > 1; n--) copy();
      el.style.setProperty('--marquee-w', one + 'px');
      el.style.setProperty('--marquee-dur', one / (parseFloat(el.getAttribute('data-marquee')) || 40) + 's');
    });
  };

  const parallax = () => {
    const els = $$('[data-parallax]');
    const shift = new Map();
    if (!els.length || still) return;
    onScroll(() =>
      els.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > w.innerHeight + 200) return;
        // Measured from where the element would sit unshifted, so the move never feeds itself.
        const y = (r.top - (shift.get(el) || 0) + r.height / 2 - w.innerHeight / 2) * -(parseFloat(el.getAttribute('data-parallax')) || 0.1);
        shift.set(el, y);
        el.style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0)';
      }),
    );
  };

  // The call bar shows once the hero has gone by, and steps aside while the
  // contact section (which has the same number, larger) is on screen.
  const callbar = () => {
    const bar = $('[data-callbar]');
    const hero = $('[data-hero]') || $('main > *');
    const contact = d.getElementById('contact');
    let was;
    if (!bar) return;
    onScroll(() => {
      const c = contact && contact.getBoundingClientRect();
      const shown = (!hero || hero.getBoundingClientRect().bottom < 0) && !(c && c.top < w.innerHeight && c.bottom > 0);
      if (shown === was) return;
      was = shown;
      bar.classList.toggle('is-shown', shown);
      // So anything else fixed to the bottom (the owner layer's tab) can sit above the bar.
      cl.toggle('callbar-on', shown);
      root.style.setProperty('--callbar-h', (shown ? bar.offsetHeight : 0) + 'px');
    });
  };

  const year = () => $$('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));

  const start = () =>
    [ready, reveal, header, nav, hours, lightbox, forms, pay, count, accordion, marquee, parallax, callbar, year].forEach((f) => {
      try {
        f();
      } catch (e) {
        // Whatever failed, nothing may be left hidden waiting for it.
        if (f === ready || f === reveal) (cl.remove('js'), cl.add('no-js'));
        if (w.console) console.error('[site.js]', e);
      }
    });
  if (d.readyState === 'loading') on(d, 'DOMContentLoaded', start);
  else start();
})();
