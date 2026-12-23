// Прокрутка роликов скроллом: каждый ролик занимает свой отрезок from–to.
export async function start(canvas, clips) {
  const ctx = canvas.getContext('2d'), tall = innerWidth / innerHeight < 1;
  let W = 1, H = 1, active = 0, now = 0;
  const list = clips.map(c => ({ ...c, url: tall && c.mobile ? c.mobile : c.src, video: null, busy: false, want: 0 }));
  const paint = () => {
    const v = list[active].video; if (!v || v.readyState < 2) return;
    const k = Math.max(W / v.videoWidth, H / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k;
    ctx.drawImage(v, (W - w) / 2, (H - h) / 2, w, h);
  };
  const seek = c => {
    const v = c.video; if (!v || c.busy) return;
    if (Math.abs(v.currentTime - c.want) < .01) return paint();
    c.busy = true; v.currentTime = c.want;
  };
  const load = async c => {
    const r = await fetch(c.url); if (!r.ok) throw new Error('Нет ролика ' + c.url);
    const v = document.createElement('video'); v.muted = v.playsInline = true; v.preload = 'auto';
    v.src = URL.createObjectURL(await r.blob());
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; v.load(); });
    v.onseeked = () => { c.busy = false; if (c === list[active]) paint(); seek(c); };
    c.video = v; frame(now);
  };
  function frame(p) {
    now = p; let i = 0; while (i < list.length - 1 && p >= list[i + 1].from) i++;
    active = i; const c = list[i]; if (!c.video) return;
    c.want = Math.min(1, Math.max(0, (p - c.from) / (c.to - c.from))) * Math.max(0, c.video.duration - .05); seek(c);
  }
  await load(list[0]);
  (async () => { for (const c of list.slice(1)) await load(c).catch(console.warn); })();
  return {
    at: p => p, frame,
    size(w, h, dpr) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); W = canvas.width; H = canvas.height; frame(now); paint(); },
  };
}
