import { addWeeks, counts, DAY, levels, ranked, top, totalSets } from '../data/aggregate'; import type { Group } from '../data/types'; import { day, muscle, nf, nSes, t } from '../i18n'; import type { App } from './app'; import { card } from './card'; import { say } from './found'; import { film, videoKind } from './video'; import { download } from './statue';
const MAIN: Group[] = ['chest', 'shoulders', 'biceps', 'triceps', 'lats', 'upper_back', 'abdominals', 'glutes', 'quadriceps', 'hamstrings', 'calves'], SHOT = 5200;
interface Shot { h: string; p: string; run: () => void }
export class Story {
  private i = -1; private t0 = 0; private raf = 0; private held = 0; private shots: Shot[]; private el = document.querySelector('#story')!; private low: Group; private url = '';
  constructor(private a: App) {
    const { S, full } = a, v = a.v!, b = v.bodies[0], c = full, king = ranked(c)[0], low = this.low = [...MAIN].sort((x, y) => c[x].total - c[y].total)[0], n = totalSets(S), ses = S.sessions.reduce((x, y) => x + y, 0), big = S.sets.indexOf(Math.max(...S.sets)), first = Math.max(S.period.from, a.ds.workouts.at(-1)?.t ?? S.period.from), every = ses ? (S.period.to - first) / DAY / ses : 0, wk = counts(S, big, big), all = a.levelsAt(a.n - 1), reset = () => { b.setLook(a.p.look); b.setValues(all); }, none = !top(c), f = a.finds[0], F = f && say(f);
    const plain = { pitch: 0.02, x: 0, y: 0.92 }; v.drag = false; v.onPick = null;
    this.shots = !n ? [{ h: nf(0), p: t('empty'), run: reset }] : [
      { h: nf(n, 0), p: none ? t('sNone') : ses < 5 ? t('s1few', { s: nSes(ses) }) : t('s1', { n: nf(ses, 0), d: nf(every) }), run: () => { b.select(null); b.setLook(a.p.look); b.setValues({}, true); b.setValues(all); v.spin = 0.18; v.move({ ...plain, yaw: 0.1, vis: 2.25 }, 0); } },
      { h: muscle(king), p: t('s2', { n: nf(c[king].total) }), run: () => { reset(); b.select(king); v.spin = 0.06; a.focus(king, 900); } },
      { h: nf(S.sets[big], 0), p: t('s3', { a: day(S.weeks[big]), b: day(addWeeks(S.weeks[big], 1) - 1) }), run: () => { b.select(null); b.setLook(a.p.look); b.setValues(levels(wk, { mode: 'top' }, top(wk), 1)); v.spin = 0.2; v.move({ ...plain, yaw: 2.4, vis: 2.05 }, 900); } },
      ...(f && F ? [{ h: F.n, p: `${F.m}. ${F.s}`, run: () => { reset(); b.select(f.g); v.spin = 0.06; if (f.g.length > 1) v.move({ ...plain, yaw: 0.35, vis: 2.05 }, 900); else a.focus(f.g[0], 900); } }] : []),
      { h: muscle(low), p: t('s4', { n: nf(c[low].total) }), run: () => { reset(); b.select(low); v.spin = 0.06; a.focus(low, 900); } },
      { h: 'Fonte', p: t('s5'), run: () => { b.select(null); b.setLook('stone'); b.setValues(all); v.spin = 0.25; v.move({ ...plain, yaw: 0.45, vis: 2.2 }, 900); } }]; if (none) this.shots = this.shots.slice(0, 1); else if (ses < 5) this.shots = [this.shots[0], this.shots[1], this.shots.at(-1)!];
    this.el.innerHTML = `<div class="tap"><button data-a="sprev" aria-label="${t('prev')}"></button><button data-a="snext" aria-label="${t('skip')}"></button></div><div><div class="prog" aria-hidden="true">${this.shots.map(() => '<i><b></b></i>').join('')}</div><div class="bar">${this.a.ds.demo ? `<span class="tag">${t(this.a.mobile ? 'demoShort' : 'demoTag')}</span>` : ''}<button class="tb" data-a="spause">${t('pause')}</button><a class="tb" href="#/body">${t('close')}</a></div></div><div class="say" aria-live="polite"></div>`; this.show(0); this.loop();
  }
  private show(i: number) { this.i = i; this.t0 = performance.now(); const s = this.shots[i]; s.run(); this.el.querySelector('.say')!.innerHTML = `<h2 class="sr">${s.h}</h2><p>${s.p}</p>`; this.a.poster(s.h); this.el.querySelectorAll<HTMLElement>('.prog b').forEach((e, k) => { e.style.width = k < i ? '100%' : '0'; }); }
  private loop = () => {
    this.raf = requestAnimationFrame(this.loop); if (this.held || this.i >= this.shots.length || document.hidden) { if (document.hidden && !this.held) this.t0 = performance.now(); return; }
    const f = (performance.now() - this.t0) / SHOT, e = this.el.querySelectorAll<HTMLElement>('.prog b')[this.i]; if (e) e.style.width = `${Math.min(1, f) * 100}%`; if (f >= 1) this.next();
  };
  private next() { if (this.i + 1 < this.shots.length) this.show(this.i + 1); else if (!this.el.querySelector('#end')) void this.end(); }
  private async end() {
    this.i = this.shots.length; this.vid = null; this.a.poster(''); const a = this.a, v = a.v!; v.spin = 0; const d = document.createElement('div'); d.id = 'end'; d.innerHTML = `<img alt=""><div><button class="btn pri w" data-a="sshare">${t('save')}</button>${videoKind() && totalSets(a.S) ? `<button class="btn w" data-a="svideo">${t('vMake')}</button>` : ''}<a class="btn w" href="#/statue">${t('toStatue')}</a><button class="btn w" data-a="sreplay">${t('replay')}</button><p class="note">${t('cardNote')}</p></div>`; this.el.append(d);
    const b = v.bodies[0]; b.setLook('athlete', true); b.setValues(a.levelsAt(a.n - 1), true); const body = v.still(1080, 1500, { body: 0, yaw: 0 }, { yaw: 0.42, pitch: 0.02, y: 0.93, x: 0.2, vis: 2.02 });
    this.blob = await card({ sets: totalSets(a.S), title: a.periodName(), c: a.full, low: this.low, demo: a.ds.demo, body }); this.url = URL.createObjectURL(this.blob); const im = d.querySelector('img')!; im.src = this.url; im.alt = `${nf(totalSets(a.S), 0)} ${t('sets')}`; if (this.can()) d.querySelector('[data-a=sshare]')!.textContent = t('share');
  }
  private blob: Blob | null = null; private f() { return new File([this.blob!], 'fonte.png', { type: 'image/png' }); } private can() { return a_mobile() && !!this.blob && !!navigator.canShare?.({ files: [this.f()] }); }
  private vid: File | null = null; private vurl = ''; private making = false; private canV() { return a_mobile() && !!this.vid && !!navigator.canShare?.({ files: [this.vid] }); }
  /** film the body being built, then show the film in place of the card */
  private async video(b: HTMLButtonElement) {
    if (this.vid) { if (this.canV()) navigator.share({ files: [this.vid] }).catch(() => {}); else download(this.vid, this.vid.name); return; } if (this.making) return;
    this.making = true; const d = this.el.querySelector('#end')!, img = d.querySelector('img')!; d.querySelectorAll<HTMLButtonElement>('button').forEach(x => { x.disabled = true; }); b.insertAdjacentHTML('afterend', `<div class="film" role="status"><p class="note">${t('vBusy')}</p><div class="prg"><i style="width:0"></i></div></div>`); const box = d.querySelector('.film')!, bar = box.querySelector('i')!;
    try { this.vid = await film(this.a, f => { bar.style.width = `${f * 100}%`; }, () => this.over); if (!this.vid) return; this.vurl = URL.createObjectURL(this.vid); const v = document.createElement('video'); Object.assign(v, { src: this.vurl, autoplay: true, loop: true, muted: true, playsInline: true, controls: true }); v.setAttribute('aria-label', t('vMake')); img.replaceWith(v); void v.play().catch(() => {}); b.textContent = t(this.canV() ? 'vShare' : 'vSave'); box.remove(); }
    catch (e) { console.error(e); box.innerHTML = `<p class="note" role="alert">${t('vErr')}</p>`; b.hidden = true; }
    finally { this.making = false; d.querySelectorAll<HTMLButtonElement>('button').forEach(x => { x.disabled = false; }); }
  }
  private over = false;
  click(a: string, b?: HTMLElement) {
    if (a === 'svideo') void this.video(b as HTMLButtonElement); else if (a === 'snext') this.next(); else if (a === 'sprev') this.show(Math.max(0, this.i - 1)); else if (a === 'sreplay') { this.el.querySelector('#end')?.remove(); this.show(0); }
    else if (a === 'spause') { const b = this.el.querySelector('[data-a=spause]')!; if (this.held) { this.t0 += performance.now() - this.held; this.held = 0; b.textContent = t('pause'); } else { this.held = performance.now(); b.textContent = t('play').split(' ')[0]; } }
    else if (a === 'sshare') { if (!this.blob) return true; if (this.can()) navigator.share({ files: [this.f()] }).catch(() => {}); else download(this.blob, 'fonte.png'); } else return false; return true;
  }
  stop() { this.over = true; if (this.vurl) URL.revokeObjectURL(this.vurl); cancelAnimationFrame(this.raf); const v = this.a.v!; v.drag = true; v.spin = 0; v.onPick = this.a.pickHandler; if (this.url) URL.revokeObjectURL(this.url); }
}
const a_mobile = () => matchMedia('(pointer:coarse)').matches;
