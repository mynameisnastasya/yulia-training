// Ролики на первом экране.
// Обычный режим: на каждую сцену свой ролик по кругу, прокрутка их меняет.
// Если у роликов указаны from и to (доли прокрутки, от 0 до 1), кадры листает сама прокрутка: такие ролики готовит prepare-clips.sh
const SCENES = [0, .2, .5, .82];
export async function start(stage, canvas, clips) {
  const tall = innerWidth / innerHeight < 1, pick = c => tall && c.mobile ? c.mobile : c.src;
  return clips[0].from === undefined ? loop(stage, clips, pick) : scrub(canvas, clips, pick);
}
async function loop(stage, clips, pick) {
  const step = clips.length <= 4 ? SCENES.slice(0, clips.length) : clips.map((_, i) => i / clips.length);
  const list = clips.map(c => { const v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none', poster: c.poster || '' }); v.dataset.src = pick(c); stage.insertBefore(v, stage.querySelector('.cap')); return v; });
  const wake = v => { if (v && !v.src) { v.src = v.dataset.src; v.preload = 'auto'; } };
  let now = -1;
  const frame = p => {
    let i = 0; while (i < list.length - 1 && p >= step[i + 1]) i++;
    if (i === now) return; now = i; wake(list[i]); wake(list[i + 1]);
    list.forEach((v, n) => { v.classList.toggle('now', n === i); if (n === i) v.play().catch(() => {}); else v.pause(); });
  };
  wake(list[0]); await new Promise((ok, no) => { list[0].onloadeddata = ok; list[0].onerror = () => no(new Error('Нет ролика ' + list[0].src)); });
  new IntersectionObserver(l => { const v = list[Math.max(0, now)]; l[0].isIntersecting ? v.play().catch(() => {}) : v.pause(); }).observe(stage);
  frame(0); return { at: p => p, frame, size() {} };
}
// steps: пары [прокрутка, место в ролике] от 0 до 1. Так свет и ракурс совпадают с подписями, а камера нигде не дёргается
function pace(c, x) {
  const s = c.steps; if (!s) return x;
  let i = 0; while (i < s.length - 2 && x > s[i + 1][0]) i++;
  const [a, u] = s[i], [b, v] = s[i + 1]; return u + (v - u) * Math.min(1, Math.max(0, (x - a) / (b - a)));
}
async function scrub(canvas, clips, pick) {
  const ctx = canvas.getContext('2d');
  let W = 1, H = 1, active = 0, now = 0, drawn = '';
  const list = clips.map(c => ({ ...c, url: pick(c), video: null, busy: false, want: 0 }));
  const zoom = p => { if (W / H > .62) return 1; const x = Math.min(1, Math.max(0, (p - .04) / .4)); return 1 + .35 * (1 - x * x * (3 - 2 * x)); };
  const paint = () => {
    const v = list[active].video; if (!v || v.readyState < 2) return;
    const id = [active, v.currentTime, W, H, zoom(now).toFixed(4)].join(); if (id === drawn) return; drawn = id; // кадр уже на экране, телефон не греем
    const k = Math.max(W / v.videoWidth, H / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k;
    // телефон: сначала крупно, потом камера отъезжает и облетает. На вертикальном экране держим верх кадра
    const z = zoom(now); ctx.drawImage(v, W / 2 - w * z / 2, W < H ? -(z - 1) * H * .463 : (H - h) / 2, w * z, h * z);
  };
  const seek = c => {
    const v = c.video; if (!v) return; if (c.busy) return paint();
    if (Math.abs(v.currentTime - c.want) < .01) return paint();
    c.busy = true; v.currentTime = c.want;
  };
  const load = async c => {
    const r = await fetch(c.url); if (!r.ok) throw new Error('Нет ролика ' + c.url);
    const v = document.createElement('video'); v.muted = v.playsInline = true; v.preload = 'auto';
    v.src = URL.createObjectURL(await r.blob());
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; v.load(); });
    await v.play().then(() => v.pause()).catch(() => {}); // Safari на iPhone не отдаёт кадры, пока ролик не запускали
    v.onseeked = () => { c.busy = false; if (c === list[active]) paint(); seek(c); };
    c.video = v; frame(now);
  };
  function frame(p) {
    now = p; let i = 0; while (i < list.length - 1 && p >= list[i + 1].from) i++;
    active = i; const c = list[i]; if (!c.video) return;
    c.want = pace(c, Math.min(1, Math.max(0, (p - c.from) / (c.to - c.from)))) * Math.max(0, c.video.duration - .05); seek(c);
  }
  await load(list[0]);
  (async () => { for (const c of list.slice(1)) await load(c).catch(console.warn); })();
  return {
    at: p => p, frame,
    size(w, h, dpr) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); W = canvas.width; H = canvas.height; frame(now); paint(); },
  };
}
