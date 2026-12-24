// Движение страницы: GSAP (ScrollTrigger, SplitText) и плавная прокрутка Lenis.
// Подключается после первого экрана. Если не загрузится или у человека отключены анимации, страница остаётся обычной и полностью читается.
const base = new URL('./vendor/', import.meta.url);
const load = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = base + f; s.onload = ok; s.onerror = () => no(new Error('Нет ' + f)); document.head.append(s); });

export async function start({ caps }) {
  await load('gsap.min.js');
  const desk = matchMedia('(hover:hover) and (pointer:fine)').matches;
  await Promise.all([load('ScrollTrigger.min.js'), load('SplitText.min.js'), desk && load('lenis.min.js'), document.fonts.ready]);
  const { gsap, ScrollTrigger, SplitText } = window, $ = q => document.querySelector(q), $$ = q => gsap.utils.toArray(q);
  gsap.registerPlugin(ScrollTrigger, SplitText);
  // что уже на экране, второй раз не прячем
  const ahead = el => el && el.getBoundingClientRect().top > innerHeight * .9;

  // плавная прокрутка: только мышь и тачпад, на телефоне родная прокрутка лучше
  if (desk) {
    const lenis = new window.Lenis({ autoRaf: false, lerp: .12, anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  }

  // раскрылся ответ или сменились карточки: высота другая, точки пересчитать
  let t; const again = () => { clearTimeout(t); t = setTimeout(() => { ScrollTrigger.sort(); ScrollTrigger.refresh(); }, 420); };
  document.addEventListener('toggle', again, true); $('#where').addEventListener('change', again);
  const wide = '(min-width:901px) and (min-height:560px) and (min-aspect-ratio:1/1)';
  // SplitText теряет неразрывные пробелы, поэтому связки вроде «8 из 10» заранее склеиваем
  const glue = el => { const w = document.createTreeWalker(el, 4), list = []; while (w.nextNode()) if (w.currentNode.data.includes('\u00a0')) list.push(w.currentNode);
    for (const n of list) n.replaceWith(...n.data.split(/([^ \n]*\u00a0[^ \n]*)/).filter(Boolean).map(x => { if (!x.includes('\u00a0')) return x; const g = document.createElement('span'); g.style.whiteSpace = 'nowrap'; g.textContent = x; return g; })); return el; };

  // пролёт: слова выезжают из-под строки и уходят вверх, шаг задаёт прокрутка
  for (const c of caps) {
    const hero = c.el.matches('.hero');
    const w = hero ? c.el.querySelectorAll('.ln>span') : new SplitText(glue(c.el.querySelector('.big')), { type: 'words', mask: 'words', wordsClass: 'w', aria: 'none' }).words;
    const tl = gsap.timeline({ paused: true });
    if (!hero) tl.fromTo(w, { yPercent: 125 }, { yPercent: 0, duration: .5, ease: 'power3.out', stagger: { amount: .5 } }, 0);
    tl.fromTo(w, { yPercent: 0 }, { yPercent: -125, duration: .5, ease: 'power2.in', stagger: { amount: .5 }, immediateRender: false }, 1);
    c.fx = (i, o) => tl.time(i + o);
  }

  // заголовки разделов: строка за строкой из-под маски
  const title = q => { const el = $(q); if (!ahead(el)) return; SplitText.create(glue(el), { type: 'lines', mask: 'lines', linesClass: 'l', autoSplit: true,
    onSplit: s => gsap.from(s.lines, { yPercent: 125, duration: 1.05, ease: 'expo.out', stagger: .1, scrollTrigger: { trigger: el, start: 'top 86%', once: true } }) }); };
  // снимок чуть крупнее рамки и медленно отъезжает, пока раздел идёт по экрану
  const drift = (q, from = 1.22, y = 5) => $$(q).forEach(el => gsap.fromTo(el, { scale: from, yPercent: -y }, { scale: 1.06, yPercent: y * .4, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));

  title('.top2 h2');
  shots();
  week();
  title('.say h2:not([hidden])');
  if (ahead($('.posts'))) gsap.from('.posts a', { x: -46, opacity: 0, duration: .9, ease: 'expo.out', stagger: .1, clearProps: 'all', scrollTrigger: { trigger: '.posts', start: 'top 84%', once: true } });
  drift('.ph2 img');

  // имя и портрет едут навстречу друг другу
  const st = { trigger: '#yulia', start: 'top bottom', end: 'top 8%', scrub: true };
  gsap.from('#yulia h2 span', { xPercent: -34, ease: 'none', scrollTrigger: st });
  gsap.from('.face', { yPercent: 30, scale: .86, transformOrigin: '50% 100%', ease: 'none', scrollTrigger: { ...st } });
  // цитата проявляется по словам
  const q = new SplitText(glue($('blockquote')), { type: 'words', aria: 'none' });
  gsap.from(q.words, { opacity: .2, ease: 'none', duration: .3, stagger: .1, scrollTrigger: { trigger: 'blockquote', start: 'top 84%', end: 'bottom 58%', scrub: true } });

  // цена: цифры перекатываются при появлении и при смене срока
  const cost = $$('.cost b').map(el => ({ el, s: new SplitText(el, { type: 'chars', mask: 'chars', charsClass: 'n', aria: 'none' }) }));
  const roll = () => { const c = cost.find(x => !x.el.hidden); return gsap.fromTo(c.s.chars, { yPercent: 112 }, { yPercent: 0, duration: .95, ease: 'expo.out', stagger: .07, overwrite: true }); };
  if (ahead($('.cost'))) { gsap.set(cost.flatMap(c => c.s.chars), { yPercent: 112 }); ScrollTrigger.create({ trigger: '.cost', start: 'top 84%', once: true, onEnter: roll }); }
  $('#term').addEventListener('change', () => { roll(); });
  drift('.ph3 img');

  title('.more>h3'); title('.qa h2'); title('#kak h2');

  // главные кнопки чуть тянутся за мышью
  if (desk) $$('.btn.main').filter(b => !b.closest('#panel') && b.id !== 'send').forEach(b => {
    b.classList.add('mag'); const o = { duration: .5, ease: 'power3.out' }, x = gsap.quickTo(b, 'x', o), y = gsap.quickTo(b, 'y', o);
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * .22); y((e.clientY - r.top - r.height / 2) * .32); });
    b.addEventListener('pointerleave', () => { x(0); y(0); });
  });

  ScrollTrigger.refresh();

  // тренировки. Компьютер: ряд замирает и снимки раскрываются по очереди. Телефон: стопка на весь экран
  function shots() {
    const row = $('#lessons'), sets = ['home', 'gym'].map(w => $$(`.les[data-w=${w}]`)), mm = gsap.matchMedia();
    // снимки на весь экран грузим заранее: домашние с первым движением по странице, зальные на подходе к разделу
    const warm = set => set.forEach(c => c.querySelectorAll('img').forEach(i => { i.loading = 'eager'; }));
    if (scrollY > 0) warm(sets[0]); else addEventListener('scroll', () => warm(sets[0]), { once: true, passive: true });
    ScrollTrigger.create({ trigger: '#vnutri', start: 'top bottom', once: true, onEnter: () => warm(sets[1]) });
    mm.add(wide, () => {
      row.classList.add('acc'); again();
      const nth = i => sets.map(s => s[i]).filter(Boolean), txt = i => nth(i).flatMap(e => [...e.querySelectorAll('.lt>*')]), veil = i => nth(i).map(e => e.querySelector('.lt'));
      gsap.set([0, 1, 2].flatMap(veil), { opacity: 0 });
      const tl = gsap.timeline({ defaults: { duration: 1, ease: 'power2.inOut' }, scrollTrigger: { trigger: row, start: 'top 64px', end: '+=190%', pin: true, scrub: .4 } });
      const open = (i, at) => tl.to(nth(i), { flexGrow: 4.2 }, at).to(veil(i), { opacity: 1, duration: .5 }, at + .4).fromTo(txt(i), { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: .55, stagger: .06, ease: 'power3.out' }, at + .45);
      const shut = (i, at) => tl.to(nth(i), { flexGrow: 1 }, at).to(veil(i), { opacity: 0, duration: .35 }, at);
      open(0, 0); shut(0, 1.6); open(1, 1.6); shut(1, 3.2); open(2, 3.2); tl.to({}, { duration: .6 });
      return () => row.classList.remove('acc');
    });
    mm.add('(max-width:900px)', () => {
      again();
      sets.forEach(s => s.slice(1).forEach((card, i) => gsap.to(s[i].querySelector('figure'), { scale: .86, opacity: .35, transformOrigin: '50% 30%', ease: 'none', scrollTrigger: { trigger: card, start: 'top bottom', end: 'top 58px', scrub: true } })));
      sets.flat().forEach(c => gsap.fromTo(c.querySelector('img'), { scale: 1.22 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: c, start: 'top bottom', end: 'top 58px', scrub: true } }));
    });
  }

  // неделя в канале. На компьютере раздел замирает, и лента телефона приходит вместе с объяснением справа
  function week() {
    const feed = $('.feed'), kids = [...feed.children], days = []; for (const k of kids) k.matches('em') ? days.push([k]) : days.at(-1).push(k);
    const come = { opacity: 0, y: 34, scale: .92, transformOrigin: '0% 100%' }, mm = gsap.matchMedia();
    mm.add(wide, () => {
      const box = $('#nedelya'), facts = $$('.facts>div'); box.classList.add('pinned'); again();
      const over = () => -Math.max(0, feed.offsetHeight - feed.parentElement.clientHeight + feed.previousElementSibling.offsetHeight);
      const tl = gsap.timeline({ defaults: { ease: 'power2.out', duration: 1 }, scrollTrigger: { trigger: box, start: 'top 64px', end: '+=130%', pin: true, scrub: .5, invalidateOnRefresh: true } });
      days.slice(1).forEach((d, i) => tl.from(d, { ...come, stagger: .25 }, i * 2 + .4).fromTo(facts[i + 1], { opacity: .16, x: 40 }, { opacity: 1, x: 0 }, i * 2 + .4));
      tl.to(feed, { y: over, ease: 'power1.inOut', duration: 1.4 }, 2.1).to({}, { duration: .7 });
      return () => box.classList.remove('pinned');
    });
    mm.add('(max-width:900px),(max-height:559px),(max-aspect-ratio:1/1)', () => { days.forEach(d => ahead(d[0]) && gsap.from(d, { ...come, duration: .6, ease: 'expo.out', stagger: .12, scrollTrigger: { trigger: d[0], start: 'top 88%', once: true } })); });
  }
}
