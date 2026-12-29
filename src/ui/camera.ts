/** Guided photo: one picture from the front, one from the side, then six points to check on the outline. Everything happens on this device; the camera stops as soon as the window closes. */
import { t, type Key } from '../i18n'; import { MODEL, outline, toSide, type Picture } from '../face/outline'; import { isSide } from '../face/side';
type Step = 'front' | 'read' | 'mid' | 'side' | 'tap' | 'edit' | 'off';
export interface Hooks { front(c: HTMLCanvasElement): Promise<Key | null>; side(s: number[]): Promise<boolean>; closed(): void }
export const canFilm = () => !!navigator.mediaDevices?.getUserMedia;
const W = 768, H = 1024, OVAL = { x: 0.5, y: 0.47, w: 0.5 }, SIDE = { x: 0.5, y: 0.47, tall: 0.3 }, NAMES: Key[] = ['m_brow', 'm_hollow', 'm_tip', 'm_under', 'm_lip', 'm_chin'];
const pixels = (c: HTMLCanvasElement): Picture => { const p = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, d = new Float32Array(c.width * c.height * 3); for (let i = 0, j = 0; i < p.length; i += 4) { d[j++] = p[i] / 255; d[j++] = p[i + 1] / 255; d[j++] = p[i + 2] / 255; } return { w: c.width, h: c.height, d }; };
export class Camera {
  private e = document.createElement('div'); private step: Step = 'front'; private stream: MediaStream | null = null; private face: 'user' | 'environment' = 'user'; private run = 0; private pic: HTMLCanvasElement | null = null; private marks: number[] = []; private msg: Key | null = null; private sound: AudioContext | null = null; private dead = false; private want: 'front' | 'side' = 'front'; /** the picture came from the front camera: shown like a mirror */ private mir = false; private hidden = () => { if (document.hidden) this.stop(); else if (!this.stream && (this.step === 'front' || this.step === 'side')) void this.film(); };
  constructor(private h: Hooks, first: 'front' | 'side', film = true) {
    this.e.id = 'cam'; this.e.setAttribute('role', 'dialog'); this.e.setAttribute('aria-modal', 'true'); this.e.setAttribute('aria-labelledby', 'camT'); document.body.append(this.e); document.querySelector<HTMLElement>('#ui')!.inert = true; this.e.addEventListener('click', this.click); this.e.addEventListener('change', this.file); this.e.addEventListener('keydown', this.key); document.addEventListener('visibilitychange', this.hidden);
    this.want = first; if (film) { this.go(first); void this.film(); } else this.go('off');
  }
  close() { if (this.dead) return; this.dead = true; this.stop(); void this.sound?.close().catch(() => {}); document.removeEventListener('visibilitychange', this.hidden); if (this.pic) this.pic.width = 0; this.e.remove(); document.querySelector<HTMLElement>('#ui')!.inert = false; this.h.closed(); }
  private stop() { this.run++; this.stream?.getTracks().forEach(x => x.stop()); this.stream = null; }
  private q<T extends Element = HTMLElement>(s: string) { return this.e.querySelector<T>(s); }
  private say(k: Key, good = false, v?: Record<string, string | number>) { const e = this.q('.hint'); if (!e) return; const s = t(k, v); if (e.textContent !== s) e.textContent = s; e.classList.toggle('good', good); this.q('.frame')?.classList.toggle('good', good); }
  private go(s: Step) {
    this.step = s; this.run++; if (s === 'front' || s === 'side') this.want = s; this.e.dataset.step = s; const live = s === 'front' || s === 'side', pick = (k: Key) => `<label class="btn w"><input class="sr" type="file" accept="image/*">${t(k)}</label>`;
    const title: Record<Step, Key> = { front: 'camFront', read: 'camFront', mid: 'camMid', side: 'camSide', tap: 'camSide', edit: 'camEdit', off: 'camOff' };
    const guide = s === 'front' ? `<ellipse cx="${OVAL.x * W}" cy="${OVAL.y * H}" rx="${W * 0.29}" ry="${W * 0.39}"/>` : `<path d="${this.shape()}"/>`;
    const foot: Record<Step, string> = {
      front: `<p class="hint" role="status">${t('camWait')}</p><div class="go"><button class="btn pri w" data-c="snap">${t('camSnap')}</button>${pick('camPick')}</div>`, read: `<p class="hint" role="status">${t('hdBusy')}</p>`,
      mid: `<p class="hint good" role="status">${t('camMidX')}</p><div class="go"><button class="btn pri w" data-c="side">${t('camAdd')}</button><button class="btn w" data-c="close">${t('camEnd')}</button></div>`,
      side: `<p class="hint" role="status">${t('camSideX')}</p><div class="go"><button class="btn pri w" data-c="timer">${t('camTimer')}</button>${pick('camPickSide')}</div>`,
      tap: `<p class="hint" role="status">${t('camTap')}</p><div class="go"><button class="btn w" data-c="side">${t('camAgain')}</button></div>`,
      edit: `<p class="hint" role="status">${t('camEditX')}</p><div class="go"><button class="btn pri w" data-c="use">${t('camUse')}</button><button class="btn w" data-c="side">${t('camAgain')}</button></div>`,
      off: `<p class="hint" role="status">${t(this.msg ?? 'camNo')}</p><div class="go">${pick(this.want === 'side' ? 'camPickSide' : 'camPick')}<button class="btn w" data-c="close">${t('close')}</button></div>`,
    };
    this.e.innerHTML = `<div class="box"><header><h2 id="camT">${t(s === 'off' && this.msg !== 'camDenied' && this.msg !== null ? 'camFront' : title[s])}</h2><button class="x" data-c="close" aria-label="${t('close')}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button></header>${s === 'off' || s === 'mid' ? '' : `<div class="frame${this.face === 'user' ? ' mir' : ''}">${live ? `<video playsinline muted autoplay></video><svg class="guide" viewBox="0 0 ${W} ${H}" aria-hidden="true">${guide}</svg><b class="count" aria-hidden="true"></b><button class="flip" data-c="flip">${t('camFlip')}</button>` : ''}</div>`}${foot[s]}</div>`;
    if (live && this.stream) this.show(); if (!live && this.pic && (s === 'read' || s === 'tap' || s === 'edit')) { const f = this.q('.frame')!; f.classList.toggle('mir', s === 'read' && this.mir); f.style.aspectRatio = `${this.pic.width}/${this.pic.height}`; f.append(this.pic); if (s === 'edit') this.handles(f); if (s === 'tap') f.addEventListener('click', this.tapped); }
    (this.q('.btn.pri') ?? this.q('.x'))!.focus({ preventScroll: true });
  }
  /** profile drawn where the person should stand, nose to the right of the real picture */
  private shape() { const k = SIDE.tall * H, x = SIDE.x * H * 1.0 + W * 0.02, y = SIDE.y * H, p = MODEL.map(([f, u]) => `${(x + f * k).toFixed(0)} ${(y - u * k).toFixed(0)}`); return `M${p.join('L')}Q${x - 0.35 * k} ${y + 0.72 * k} ${x - 0.62 * k} ${y + 0.62 * k}V${y + 1.05 * k}M${p[0]}C${x - 0.05 * k} ${y - 1.12 * k} ${x - 1.5 * k} ${y - 1.12 * k} ${x - 1.5 * k} ${y - 0.2 * k}Q${x - 1.5 * k} ${y + 0.3 * k} ${x - 1.25 * k} ${y + 0.5 * k}V${y + 1.05 * k}`; }
  private async film() {
    this.stop(); const me = this.run; if (!canFilm()) { this.go('off'); return; }
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: this.face, width: { ideal: 1280 }, height: { ideal: 960 } } }); if (this.dead || me !== this.run) { s.getTracks().forEach(x => x.stop()); return; } this.stream = s; const m = s.getVideoTracks()[0]?.getSettings().facingMode; if (m === 'environment' || m === 'user') this.face = m; this.show(); }
    catch (e) { if (this.dead || me !== this.run) return; const n = (e as Error).name; this.msg = n === 'NotAllowedError' ? 'camDenied' : 'camNo'; this.go('off'); }
  }
  private show() { const v = this.q<HTMLVideoElement>('video'); if (!v) return; this.q('.frame')!.classList.toggle('mir', this.face === 'user'); v.srcObject = this.stream; void v.play().catch(() => {}); if (this.step === 'front') void this.watch(); }
  /** the part of the video seen in the frame */
  private grab(w = W, h = H) { const v = this.q<HTMLVideoElement>('video'); if (!v?.videoWidth) return null; const c = document.createElement('canvas'), k = Math.min(v.videoWidth / w, v.videoHeight / h); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true })!.drawImage(v, (v.videoWidth - w * k) / 2, (v.videoHeight - h * k) / 2, w * k, h * k, 0, 0, w, h); return c; }
  /** says what to change, and takes the picture alone once all is right for a second */
  private async watch() {
    const me = ++this.run, ok = () => !this.dead && me === this.run && this.step === 'front'; let since = 0, shade = 0, glance; try { ({ glance } = await import('../face/photo')); } catch { return; }
    while (ok()) {
      const c = this.grab(384, 512); if (!c) { await new Promise(r => setTimeout(r, 120)); continue; } let g; try { g = await glance(c); } catch (e) { console.error(e); if (ok()) this.say('camManual'); return; } if (!ok()) return;
      let k: Key | null = !g.n ? 'camNone' : g.n > 1 ? 'camMany' : g.w < 0.36 ? 'camNear' : g.w > 0.64 ? 'camFar' : Math.abs(g.x - OVAL.x) > 0.1 || Math.abs(g.y - OVAL.y) > 0.1 ? 'camCentre' : Math.abs(g.turn) > 0.17 ? 'camStraight' : Math.abs(g.roll) > 0.14 ? 'camLevel' : g.light < 0.2 ? 'camDark' : g.uneven > 0.55 ? 'camUneven' : g.open > 0.12 ? 'camMouth' : null;
      /* a shaded side is worth a tip, not a refusal: the room may have no better light */ if (k === 'camUneven') { shade ||= performance.now(); if (performance.now() - shade > 4000) k = null; }
      if (k) { since = 0; this.say(k); } else { const now = performance.now(); since ||= now; this.say('camHold', true); if (now - since > 1000) { void this.snap(); return; } } await new Promise(r => setTimeout(r, 90));
    }
  }
  private async snap() { const c = this.grab(); this.mir = this.face === 'user'; if (c) await this.front(c); }
  private async front(c: HTMLCanvasElement) { this.pic = c; this.go('read'); const me = this.run, bad = await this.h.front(c); if (this.dead || me !== this.run) return; if (!bad) { this.go('mid'); return; } this.msg = bad; if (this.stream) { this.go('front'); this.run++; this.say(bad); await new Promise(r => setTimeout(r, 3500)); if (!this.dead && this.step === 'front') void this.watch(); } else this.go('off'); }
  private beep(hz: number, s = 0.09) { try { const a = this.sound ??= new AudioContext(), o = a.createOscillator(), g = a.createGain(); void a.resume().catch(() => {}); o.frequency.value = hz; g.gain.setValueAtTime(0.18, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + s); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + s); } catch { /* no sound */ } }
  /** from the side nobody sees the screen: beeps count down, then the clearest of five pictures is kept */
  private async timer() {
    if (!this.stream) return; const me = ++this.run, ok = () => !this.dead && me === this.run && this.step === 'side', n = this.q('.count')!, b = this.q<HTMLButtonElement>('[data-c=timer]')!; b.disabled = true; this.say('camTurn');
    for (let i = 5; i; i--) { n.textContent = String(i); this.beep(i < 3 ? 880 : 660); await new Promise(r => setTimeout(r, 1000)); if (!ok()) return; }
    n.textContent = ''; const shots: HTMLCanvasElement[] = []; for (let i = 0; i < 5; i++) { const c = this.grab(); if (c) shots.push(c); await new Promise(r => setTimeout(r, 180)); if (!ok()) return; } this.beep(1320, 0.35); navigator.vibrate?.(120); if (!shots.length) { b.disabled = false; return; }
    let best = -1; for (const c of shots) { const o = outline(pixels(c), { right: true, guide: SIDE }), v = o.sure + (isSide(toSide(o.marks)) ? 1 : 0); if (v > best) { best = v; this.pic = c; this.marks = o.marks; } await new Promise(r => setTimeout(r)); if (!ok()) return; } this.go('edit');
  }
  private file = async (e: Event) => { const i = e.target as HTMLInputElement, f = i.files?.[0]; i.value = ''; if (!f) return; const side = this.want === 'side'; this.run++; let c; try { c = await (await import('../face/photo')).picture(f); } catch { this.msg = 'f_file'; this.stop(); if (!this.dead) this.go('off'); return; } if (this.dead) return; if (!side) { this.mir = false; await this.front(c); return; } this.pic = c; this.go('tap'); };
  private tapped = (e: MouseEvent) => { if (this.step !== 'tap' || !this.pic) return; const r = this.pic.getBoundingClientRect(), p: [number, number] = [(e.clientX - r.left) / r.width * this.pic.width, (e.clientY - r.top) / r.height * this.pic.height]; this.marks = outline(pixels(this.pic), { tap: p }).marks; this.go('edit'); };
  /** six points to drag, with a magnifier because the finger hides them; arrow keys work too */
  private handles(f: HTMLElement) {
    const c = this.pic!, svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', `0 0 ${c.width} ${c.height}`); svg.setAttribute('class', 'guide'); svg.innerHTML = '<polyline/>'; f.append(svg); const lens = document.createElement('canvas'); lens.className = 'lens'; lens.width = lens.height = 220; lens.hidden = true; f.append(lens);
    const btn = NAMES.map((k, i) => { const b = document.createElement('button'); b.className = 'mark'; b.dataset.i = String(i); b.setAttribute('aria-label', t(k)); b.innerHTML = '<i></i>'; f.append(b); return b; });
    const draw = () => { const m = this.marks; svg.firstElementChild!.setAttribute('points', m.join(' ')); btn.forEach((b, i) => { b.style.left = `${m[i * 2] / c.width * 100}%`; b.style.top = `${m[i * 2 + 1] / c.height * 100}%`; }); const ok = isSide(toSide(m)); this.q<HTMLButtonElement>('[data-c=use]')!.disabled = !ok; this.say(ok ? 'camEditX' : 'camOrder'); }, put = (i: number, x: number, y: number) => { this.marks[i * 2] = Math.min(c.width, Math.max(0, x)); this.marks[i * 2 + 1] = Math.min(c.height, Math.max(0, y)); draw(); };
    const zoom = (i: number) => { const s = c.width / f.clientWidth * 40, x = this.marks[i * 2], y = this.marks[i * 2 + 1], g = lens.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 220, 220); g.drawImage(c, x - s, y - s, 2 * s, 2 * s, 0, 0, 220, 220); g.strokeStyle = '#008CFF'; g.lineWidth = 3; g.beginPath(); g.moveTo(110, 86); g.lineTo(110, 134); g.moveTo(86, 110); g.lineTo(134, 110); g.stroke(); lens.classList.toggle('r', x < c.width / 2); this.say(NAMES[i]); };
    btn.forEach((b, i) => {
      let from: number[] | null = null; b.onpointerdown = e => { e.preventDefault(); b.focus({ preventScroll: true }); b.setPointerCapture(e.pointerId); from = [e.clientX, e.clientY, this.marks[i * 2], this.marks[i * 2 + 1]]; lens.hidden = false; zoom(i); };
      b.onpointermove = e => { if (!from) return; const k = c.width / f.clientWidth; put(i, from[2] + (e.clientX - from[0]) * k, from[3] + (e.clientY - from[1]) * k); zoom(i); }; b.onpointerup = b.onpointercancel = () => { from = null; lens.hidden = true; draw(); };
      b.onkeydown = e => { const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key]; if (!d) return; e.preventDefault(); const k = c.width / 300; put(i, this.marks[i * 2] + d[0] * k, this.marks[i * 2 + 1] + d[1] * k); };
    }); draw();
  }
  private key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); this.close(); } };
  private click = async (e: MouseEvent) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-c]'); if (!b) return; const a = b.dataset.c;
    if (a === 'close') this.close(); else if (a === 'snap') { if (this.stream) { this.run++; await this.snap(); } } else if (a === 'flip') { this.face = this.face === 'user' ? 'environment' : 'user'; const s = this.step as 'front' | 'side'; this.stop(); this.go(s); void this.film(); }
    else if (a === 'side') { this.go('side'); if (!this.stream) void this.film(); } else if (a === 'timer') void this.timer(); else if (a === 'use') { const s = toSide(this.marks); (b as HTMLButtonElement).disabled = true; if (await this.h.side(s)) this.close(); else (b as HTMLButtonElement).disabled = false; }
  };
}
