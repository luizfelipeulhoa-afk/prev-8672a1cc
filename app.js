{
  const FPS = 24, FRAMES = 625;
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const libs = !!(window.gsap && window.ScrollTrigger && window.SplitText && window.Lenis);
  const animate = libs && !reduce;

  // Seletor de planos (funciona com ou sem animação)
  const tabs = $$('.tabs [role=tab]');
  function pick(t) {
    tabs.forEach(b => {
      const on = b === t;
      b.setAttribute('aria-selected', on);
      b.tabIndex = on ? 0 : -1;
      const pane = document.getElementById(b.getAttribute('aria-controls'));
      pane.hidden = !on;
      if (on && animate) gsap.fromTo(pane, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' });
    });
  }
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => pick(b));
    b.addEventListener('keydown', e => {
      const d = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const n = tabs[(i + d + tabs.length) % tabs.length];
      pick(n);
      n.focus();
    });
  });

  // Pula para um quadro do filme sem empilhar pedidos: guarda o último e aplica quando o vídeo termina o anterior.
  function makeScrub(v) {
    let want = -1, busy = false;
    const go = () => {
      if (want < 0 || v.readyState < 1) return;
      const t = (want + 0.5) / FPS;
      want = -1;
      if (Math.abs(v.currentTime - t) < 0.01) return;
      busy = true;
      v.currentTime = t;
    };
    v.addEventListener('seeked', () => { busy = false; go(); });
    v.addEventListener('loadeddata', () => { busy = false; go(); });
    return f => { want = Math.round(Math.max(0, Math.min(FRAMES - 1, f))); if (!busy) go(); };
  }

  const mb = n => (n / 1048576).toFixed(1).replace('.', ',');

  // O filme vai inteiro para a memória e alimenta o hero e os 3 painéis do sistema.
  async function loadFilm() {
    const load = $('.load'), txt = $('.load-txt'), fill = $('.load b');
    const small = matchMedia('(max-width: 900px)').matches || (navigator.connection && navigator.connection.saveData);
    const src = small ? 'media/hero-960.mp4' : 'media/hero-1280.mp4';
    try {
      const r = await fetch(src);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const total = +r.headers.get('content-length') || 0;
      let blob;
      if (r.body && total) {
        const reader = r.body.getReader();
        const parts = [];
        let got = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          parts.push(value);
          got += value.length;
          txt.textContent = `Filme 3D ${mb(got)} de ${mb(total)} MB`;
          fill.style.width = (got / total * 100).toFixed(1) + '%';
        }
        blob = new Blob(parts, { type: 'video/mp4' });
      } else {
        blob = await r.blob();
      }
      const url = URL.createObjectURL(blob);
      $$('video').forEach(v => {
        v.addEventListener('loadeddata', () => {
          v.play().then(() => v.pause()).catch(() => {}); // o iPhone só desenha quadros depois de um play
          v.classList.add('ok');
        }, { once: true });
        v.src = url;
      });
      load.classList.add('done');
    } catch (e) {
      txt.textContent = 'O filme não carregou. O resto da página segue normal.';
      setTimeout(() => load.classList.add('done'), 5000);
    }
  }

  // 12 · Jogo final: a foto suja fica num canvas por cima da limpa e o dedo (ou o mouse) apaga a sujeira.
  function cleanGame() {
    const sec = $('.clean'), scene = $('.scene', sec), cv = $('.dirt', sec), ctx = cv.getContext('2d');
    const img = $('.clean-img', sec), noz = $('.nozzle', sec), bar = $('.meter b', sec), pct = $('.pct', sec);
    const radios = $$('.surf [role=radio]', sec);
    const SURF = {
      vidro: { clean: 'vidro-limpo', dirty: 'vidro-sujo', alt: 'Vidro da fachada limpo, refletindo o pôr do sol e as palmeiras' },
      placa: { clean: 'placa-limpa', dirty: 'placa-suja', alt: 'Placas solares limpas ao fim da tarde' }
    };
    const probe = Object.assign(document.createElement('canvas'), { width: 64, height: 36 });
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    const DONE_AT = 0.7;
    let kind = 'vidro', dirty = null, r = 60, last = null, down = false, lastCheck = 0, finished = false, autoTl = null, split = null;
    $('.hint-txt', sec).textContent = matchMedia('(hover: hover)').matches ? 'Clique e arraste para limpar' : 'Passe o dedo para limpar';

    function paint() {
      const w = cv.width, h = cv.height, k = w / 1600, rnd = Math.random;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, h);
      if (dirty) { // mesmo corte do object-fit: cover da foto limpa
        const s = Math.max(w / dirty.naturalWidth, h / dirty.naturalHeight), dw = dirty.naturalWidth * s, dh = dirty.naturalHeight * s;
        ctx.drawImage(dirty, (w - dw) / 2, (h - dh) / 2, dw, dh);
        ctx.fillStyle = kind === 'vidro' ? 'rgba(84,66,44,.28)' : 'rgba(130,84,50,.18)'; // véu de poeira: deixa a diferença do antes e depois bem visível
        ctx.fillRect(0, 0, w, h);
        return;
      }
      // plano B, sem a foto suja: sujeira desenhada
      const glass = kind === 'vidro';
      ctx.fillStyle = glass ? 'rgba(88,76,60,.9)' : 'rgba(146,98,62,.9)';
      ctx.fillRect(0, 0, w, h);
      const blot = (x, y, rad, c) => { const g = ctx.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
      for (let i = 0; i < 220; i++) blot(rnd() * w, rnd() * h, (20 + rnd() * 90) * k, `rgba(${glass ? '52,42,30' : '120,66,34'},${0.12 + rnd() * 0.25})`);
      if (glass) for (let i = 0; i < 160; i++) { // escorridos de chuva
        const x = rnd() * w, y = rnd() * h * 0.9, len = (60 + rnd() * 300) * k, g = ctx.createLinearGradient(0, y, 0, y + len);
        g.addColorStop(0, `rgba(48,38,26,${0.25 + rnd() * 0.3})`); g.addColorStop(1, 'rgba(48,38,26,0)');
        ctx.fillStyle = g; ctx.fillRect(x, y, (1 + rnd() * 4) * k, len);
      }
      ctx.fillStyle = 'rgba(30,22,14,.3)';
      for (let i = 0; i < 2500; i++) ctx.fillRect(rnd() * w, rnd() * h, 2 * k + 1, 2 * k + 1);
    }

    function size() {
      const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(scene.clientWidth * dpr), h = Math.round(scene.clientHeight * dpr);
      if (!w || !h || (w === cv.width && h === cv.height)) return;
      cv.width = w; cv.height = h;
      r = Math.max(34, Math.min(scene.clientWidth, scene.clientHeight) * 0.08) * dpr;
      noz.style.setProperty('--r', (r / dpr) * 2 + 'px');
      if (!finished) paint();
    }

    function dab(x, y) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    function stroke(x, y) { // liga o ponto anterior ao atual para o traço não falhar em movimento rápido
      ctx.globalCompositeOperation = 'destination-out';
      if (last) {
        const dx = x - last.x, dy = y - last.y, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (r * 0.3)));
        for (let i = 1; i <= n; i++) dab(last.x + (dx * i) / n, last.y + (dy * i) / n);
      } else dab(x, y);
      last = { x, y };
    }

    const show = p => { const v = Math.min(100, Math.round(p * 100)); bar.style.width = v + '%'; pct.textContent = v + '% limpo'; };
    function check() {
      pctx.clearRect(0, 0, 64, 36);
      pctx.drawImage(cv, 0, 0, 64, 36);
      const a = pctx.getImageData(0, 0, 64, 36).data;
      let c = 0;
      for (let i = 3; i < a.length; i += 4) if (a[i] < 60) c++;
      const p = c / (a.length / 4);
      show(p);
      if (p >= DONE_AT) finish();
    }

    function finish() {
      if (finished) return;
      finished = true; down = false; last = null;
      if (autoTl) autoTl.kill();
      noz.classList.remove('on');
      show(1);
      sec.classList.add('done');
      split = split || SplitText.create($('.final-h', sec), { type: 'words,chars', mask: 'words' });
      gsap.fromTo(split.chars, { yPercent: 115 }, { yPercent: 0, stagger: 0.025, duration: 0.9, ease: 'power4.out', delay: 0.6 });
      gsap.fromTo($$('.final-in p, .final-in .btn', sec), { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, stagger: 0.12, duration: 0.6, delay: 1.3 });
    }

    function load(k) {
      kind = k; finished = false; dirty = null; last = null;
      if (autoTl) autoTl.kill();
      sec.classList.remove('done');
      img.src = `media/${SURF[k].clean}.jpg`;
      img.alt = SURF[k].alt;
      show(0);
      size();
      paint();
      const d = new Image();
      d.onload = () => { if (kind === k && !finished) { dirty = d; paint(); } };
      d.src = `media/${SURF[k].dirty}.jpg`;
    }

    const aim = (x, y) => { noz.style.transform = `translate(${x}px,${y}px)`; };
    const pos = e => { const b = cv.getBoundingClientRect(), s = cv.width / b.width; aim(e.clientX - b.left, e.clientY - b.top); return [(e.clientX - b.left) * s, (e.clientY - b.top) * s]; };
    cv.addEventListener('pointerdown', e => {
      if (finished) return;
      if (autoTl) autoTl.kill();
      down = true; last = null;
      cv.setPointerCapture(e.pointerId);
      noz.classList.add('on');
      stroke(...pos(e));
    });
    cv.addEventListener('pointermove', e => {
      const p = pos(e);
      if (!down) return;
      stroke(...p);
      if (e.timeStamp - lastCheck > 200) { lastCheck = e.timeStamp; check(); }
    });
    const up = e => { if (!down) return; down = false; last = null; if (e.pointerType !== 'mouse') noz.classList.remove('on'); check(); };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !finished) noz.classList.add('on'); });
    cv.addEventListener('pointerleave', () => { if (!down) noz.classList.remove('on'); });

    // "Limpar com o drone": o jato varre a superfície em zigue-zague, como o drone faz na fachada
    $('.auto', sec).addEventListener('click', () => {
      if (finished) return;
      if (autoTl) autoTl.kill();
      const w = cv.width, h = cv.height, dpr = w / scene.clientWidth, rows = Math.max(3, Math.ceil(h / (r * 1.4))), o = { x: 0 };
      noz.classList.add('on');
      autoTl = gsap.timeline({ onComplete: finish });
      for (let i = 0; i < rows; i++) {
        const y = ((i + 0.5) * h) / rows, a = i % 2 ? w + r : -r, b = i % 2 ? -r : w + r;
        autoTl.fromTo(o, { x: a }, { x: b, duration: 0.24, ease: 'none', onStart: () => { last = null; }, onUpdate: () => { stroke(o.x, y); aim(o.x / dpr, y / dpr); } });
      }
    });

    radios.forEach((b, i) => {
      b.addEventListener('click', () => pick(b));
      b.addEventListener('keydown', e => {
        const d = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const n = radios[(i + d + radios.length) % radios.length];
        pick(n);
        n.focus();
      });
    });
    function pick(b) { // tocar de novo na mesma superfície recomeça o jogo
      radios.forEach(x => { const on = x === b; x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; });
      load(b.dataset.s);
    }

    new ResizeObserver(size).observe(scene);
    load('vidro');
  }

  function init() {
    gsap.registerPlugin(ScrollTrigger, SplitText);
    ScrollTrigger.config({ ignoreMobileResize: true });

    const lenis = window.lenis = new Lenis({ lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const el = $(a.getAttribute('href'));
      if (el) { e.preventDefault(); lenis.scrollTo(el); }
    }));

    gsap.to('.nav-bar', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: true } });

    // 1 · Hero: um pino longo, o filme e as frases andam juntos
    const heroSeek = makeScrub($('.hero video'));
    const tc = $('.hud .tc');
    const beats = $$('.beat');
    const splits = beats.map(b => SplitText.create(b.querySelector('.big'), { type: 'words,chars', mask: 'words' }));
    const R = [[0, 108], [125, 215], [222, 300], [306, 494], [505, 625]];
    const st = { f: 0 };
    // tela em pé: o vídeo 16:9 corta as laterais, então o enquadramento segue o drone na cena final ([quadro, centro do drone de 0 a 1])
    const heroV = $('.hero video');
    const PAN = [[0, 0.5], [503, 0.5], [504, 0.36], [537, 0.42], [563, 0.55], [579, 0.7], [595, 0.8], [611, 0.68], [624, 0.65]];
    const pan = f => {
      const v = innerWidth / innerHeight / (16 / 9); // parte visível da largura do vídeo
      if (v >= 1) return;
      let i = 1;
      while (i < PAN.length - 1 && PAN[i][0] < f) i++;
      const [f0, c0] = PAN[i - 1], [f1, c1] = PAN[i], c = c0 + (c1 - c0) * Math.min(1, Math.max(0, (f - f0) / (f1 - f0)));
      heroV.style.objectPosition = `${Math.min(100, Math.max(0, ((c - v / 2) / (1 - v)) * 100)).toFixed(1)}% 50%`;
    };
    const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.hero', pin: true, start: 'top top', end: '+=750%', scrub: 0.6 } });
    tl.to(st, { f: FRAMES - 1, duration: FRAMES - 1, onUpdate() { heroSeek(st.f); pan(st.f); tc.textContent = '00:' + String(Math.floor(st.f / FPS)).padStart(2, '0'); } }, 0);
    tl.to('.cue', { autoAlpha: 0, duration: 12 }, 0);
    beats.forEach((b, i) => {
      const ch = splits[i].chars, [s, e] = R[i];
      if (i > 0) {
        tl.set(b, { visibility: 'visible' }, s);
        tl.fromTo(ch, { yPercent: 115 }, { yPercent: 0, stagger: 0.5, duration: 10, ease: 'power3.out' }, s);
      }
      if (i < beats.length - 1) {
        if (i === 0) tl.to(b.querySelectorAll('.sub,.btn'), { autoAlpha: 0, y: -24, duration: 8 }, e - 14);
        tl.to(ch, { yPercent: -115, stagger: 0.3, duration: 8, ease: 'power2.in' }, e - 10);
        tl.set(b, { visibility: 'hidden' }, e);
      }
    });
    // o único movimento que roda sozinho: a abertura
    gsap.from(splits[0].chars, { yPercent: 115, stagger: 0.018, duration: 1.1, ease: 'power4.out', delay: 0.15 });
    gsap.from('.b0 .sub, .b0 .btn, .hud, .hero .finder i', { autoAlpha: 0, y: 14, stagger: 0.07, duration: 0.8, ease: 'power2.out', delay: 0.75 });

    // 2 · Manifesto: palavra por palavra acende
    const mw = SplitText.create('.mani', { type: 'words' }).words;
    gsap.fromTo(mw, { opacity: 0.12 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: '.manifesto', start: 'top 70%', end: 'bottom 65%', scrub: true } });

    // 3 · Sistema: o scroll vertical vira horizontal
    const track = $('.track');
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    const hT = gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: { trigger: '.system', pin: true, start: 'top top', end: () => '+=' + dist(), scrub: true, invalidateOnRefresh: true, onUpdate: s => gsap.set('.sys-bar', { scaleX: s.progress }) }
    });
    $$('.panel[data-a]').forEach(p => {
      const seek = makeScrub($('video', p));
      const a = +p.dataset.a, b = +p.dataset.b;
      ScrollTrigger.create({ trigger: p, containerAnimation: hT, start: 'left 85%', end: 'right 45%', onUpdate: s => seek(a + (b - a) * s.progress) });
      gsap.fromTo($$('.shot img, .shot video', p), { xPercent: -6, scale: 1.14 }, { xPercent: 6, scale: 1.14, ease: 'none', scrollTrigger: { trigger: p, containerAnimation: hT, start: 'left right', end: 'right left', scrub: true } });
      gsap.from($('.n', p), { xPercent: 70, ease: 'none', scrollTrigger: { trigger: p, containerAnimation: hT, start: 'left right', end: 'left 25%', scrub: true } });
    });

    // 4 · Varredura: a linha do jato atravessa a tela e deixa o vidro limpo
    const wt = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.wipe', pin: true, start: 'top top', end: '+=160%', scrub: true, invalidateOnRefresh: true } });
    wt.fromTo('.wipe .after', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1 }, 0.1)
      .fromTo('.jet', { x: 0 }, { x: () => innerWidth, duration: 1 }, 0.1)
      .to('.l-before', { autoAlpha: 0, duration: 0.08 }, 0.55)
      .to('.l-after', { autoAlpha: 1, duration: 0.08 }, 0.6)
      .to({}, { duration: 0.15 });

    // 5 · Duelo: as colunas andam em sentidos opostos e o jeito antigo é riscado
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.duel', pin: true, start: 'top top', end: '+=140%', scrub: true } })
      .fromTo('.col-old', { yPercent: -30 }, { yPercent: 12 }, 0)
      .fromTo('.col-new', { yPercent: 30 }, { yPercent: -12 }, 0)
      .to('.col-old s', { backgroundSize: '100% 4px', stagger: 0.12, duration: 0.25 }, 0.1);

    // 6 · Lente: o círculo abre como a câmera do drone e os serviços passam em profundidade
    const lt = gsap.timeline({ scrollTrigger: { trigger: '.lens', pin: true, start: 'top top', end: '+=360%', scrub: 0.5 } });
    lt.fromTo('.lens-bg', { clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(78% at 50% 50%)', ease: 'power2.in', duration: 1 })
      .fromTo('.lens-bg img', { scale: 1.5 }, { scale: 1, ease: 'none', duration: 1.4 }, 0);
    const svcs = $$('.svc');
    svcs.forEach((s, i) => {
      lt.fromTo(s, { autoAlpha: 0, scale: 0.55 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'power2.out' }, i ? '>' : '-=0.35');
      if (i < svcs.length - 1) lt.to(s, { autoAlpha: 0, scale: 3, duration: 0.5, ease: 'power2.in' }, '+=0.45');
      else lt.to({}, { duration: 0.45 });
    });

    // 7 · Rota: o drone desce pela linha e acende cada passo
    const steps = $('.steps');
    const routeST = { trigger: steps, start: 'top 55%', end: 'bottom 55%', scrub: true };
    gsap.to('.line i', { scaleY: 1, ease: 'none', scrollTrigger: routeST });
    gsap.fromTo('.drone', { y: 0 }, { y: () => steps.offsetHeight - 24, ease: 'none', scrollTrigger: { ...routeST, invalidateOnRefresh: true } });
    $$('.steps li').forEach(li => ScrollTrigger.create({
      trigger: li, start: 'top 57%',
      onEnter: () => li.classList.add('on'), onLeaveBack: () => li.classList.remove('on')
    }));

    // 9 · Letreiro: gira sozinho e acelera ou inverte com o scroll
    const loops = $$('.mq').map((m, i) => {
      const inn = $('.mq-in', m);
      inn.append(...[...inn.children].map(n => { const k = n.cloneNode(true); k.setAttribute('aria-hidden', 'true'); return k; }));
      return i ? gsap.fromTo(inn, { xPercent: -50 }, { xPercent: 0, ease: 'none', duration: 34, repeat: -1 })
               : gsap.to(inn, { xPercent: -50, ease: 'none', duration: 34, repeat: -1 });
    });
    ScrollTrigger.create({
      trigger: '.areas', start: 'top bottom', end: 'bottom top',
      onUpdate: s => {
        const boost = s.direction * (1 + Math.min(Math.abs(s.getVelocity()) / 250, 7));
        loops.forEach(l => gsap.timeline().to(l, { timeScale: boost, duration: 0.15, overwrite: true }).to(l, { timeScale: s.direction, duration: 1.2 }));
      }
    });

    // 10 · Selos: as letras se enchem com o scroll
    gsap.to('.seal', { backgroundPosition: '0% 0%', stagger: 0.3, ease: 'none', scrollTrigger: { trigger: '.seals', start: 'top 75%', end: 'bottom 75%', scrub: true } });

    // 12 · Final: o visitante limpa e o lema aparece
    cleanGame();
    if (matchMedia('(hover: hover)').matches) {
      const m = $('.magnet');
      const xTo = gsap.quickTo(m, 'x', { duration: 0.4, ease: 'power3' });
      const yTo = gsap.quickTo(m, 'y', { duration: 0.4, ease: 'power3' });
      m.addEventListener('mousemove', e => { const r = m.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * 0.3); yTo((e.clientY - r.top - r.height / 2) * 0.3); });
      m.addEventListener('mouseleave', () => { xTo(0); yTo(0); });
    }

    addEventListener('load', () => ScrollTrigger.refresh());
    loadFilm();
  }

  if (animate) {
    document.fonts.ready.then(init);
  } else {
    root.classList.add('static');
    $('.hero .poster').src = 'media/f431.jpg';
  }
}
