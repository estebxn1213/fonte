import { addWeeks, clay, counts, DAY, exercises, GOALS, JUMP, MAX_GOAL, SCALE, scaleOf, lastTrained, levels, monday, months, periodOf, ranked, series, top, totalSets, type Counts, type Goals, type Month, type Period, type PeriodKey, type Reference, type Series } from '../data/aggregate';
import { demo } from '../data/demo'; import { findings, weekly, type Finding } from '../data/findings'; import { AuthError, disconnect, loadHevy } from '../data/hevy'; import { gain, late, nextSession, pace, plan, recent, type Pick } from '../data/next'; import { GROUPS, isGroup, type Dataset, type Group, type SetEntry } from '../data/types';
import { ago, day, getLang, month, muscle, nf, nSes, nSets, setLang, t, type Key, type Lang } from '../i18n';
import { heat, type Look, type Sex } from '../three/body'; import { BARE, GLASSES, HAIR, TONES, type Glasses, type Hair, type Head, type Tone } from '../three/head'; import { isPrint } from '../face/frame'; import { isSide } from '../face/side'; import { Viewer, type Slot } from '../three/viewer';
import { curve, foundPanel, list, workBox } from './found'; import { monthLevels, monthName, monthSlots, monthsPanel, monthTags } from './months'; import { lastCard, weekLevels, weekOf, weekPanel, type Week } from './week';
import { privacy } from './privacy'; import { MAX_H, MIN_H } from './statue'; import { Story } from './story';
import type { Solid } from '../statue/sdf';

export const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const CAM = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6h3.2l1.4-2h5.8l1.4 2h3.2v10h-15z"/><circle cx="10" cy="10.7" r="3"/></svg>';
export const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector(q) as unknown as T;
export const hex = (v: number) => '#' + heat(v).getHexString();
const FRONT: Group[] = ['shoulders', 'chest', 'biceps', 'abdominals', 'forearms', 'adductors', 'quadriceps'], BACK: Group[] = ['traps', 'upper_back', 'triceps', 'lats', 'lower_back', 'glutes', 'hamstrings', 'calves'];
type Route = 'home' | 'body' | 'muscle' | 'head' | 'found' | 'week' | 'story' | 'statue' | 'next' | 'compare' | 'privacy';
type Span = 'mon' | 'c12' | 'c26' | 'cy';
const ICON = { play: '<svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true"><path d="M2 1.5v17L17 10z" fill="currentColor"/></svg>', pause: '<svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true"><path d="M1 0h5v18H1zM10 0h5v18h-5z" fill="currentColor"/></svg>' };
const KEY = 'fonte.prefs', LINK = 'fonte.linked', SEEN = 'fonte.seen';
/** where a silent update from Hevy disturbs nothing */
const CALM = new Set<Route>(['home', 'body', 'muscle', 'found', 'week', 'compare']), STALE = 15 * 60000;
interface Prefs { lang: Lang; sex: Sex; chose: boolean; head: Head; cut: boolean; look: 'athlete' | 'anatomy'; ref: Reference['mode']; goals: Goals; mins: number }
const TIMES = [20, 30, 45, 60], MIN_T = 10, MAX_T = 180;

export class App {
  ds!: Dataset; p: Prefs; period: PeriodKey = '12m'; week = 0; playing = false; sculpt = true; route: Route = 'home'; g: Group | null = null; back = false; span: Span = 'mon'; sel: number[] = []; mon: Month[] = []; finds: Finding[] = []; fi = 0; wk!: Week; wkOn = true; seen = 0; vacant = false; private at = 0; private wkT = 0; private inst: (Event & { prompt(): Promise<unknown> }) | null = null; picks: Pick[] | null = null; ses = false; goalsOpen = false; ownTime = false; timeTxt = ''; story: Story | null = null; v: Viewer | null = null;
  S!: Series; full!: Counts; topTotal = 0; private allTop = 0; private timer = 0; private st = { name: '', year: String(new Date().getFullYear()), h: 150, custom: false, hx: '150', fin: 'stone' as 'stone' | 'bronze', busy: false, f: 0, solid: null as Solid | null, err: false, key: '' };
  constructor() {
    let s: Partial<Prefs> = {}; try { s = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { /* storage blocked */ }
    this.p = this.prefs(s); this.ownTime = !TIMES.includes(this.p.mins); this.timeTxt = String(this.p.mins); setLang(this.p.lang);
  }
  private prefs(s: Partial<Prefs>): Prefs {
    return { lang: s.lang === 'fr' || s.lang === 'en' ? s.lang : navigator.language.startsWith('fr') ? 'fr' : 'en', sex: s.sex === 'female' ? 'female' : 'male', chose: s.chose === true, cut: s.cut === true, head: this.headOf(s.head, s.cut === true), look: s.look === 'anatomy' ? 'anatomy' : 'athlete', ref: s.ref === 'target' ? 'target' : 'top', goals: Object.fromEntries(GROUPS.map(g => { const n = s.goals?.[g]; return [g, typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= MAX_GOAL ? n : GOALS[g]]; })) as Goals, mins: Number.isInteger(s.mins) && s.mins! >= MIN_T && s.mins! <= MAX_T ? s.mins! : 45 };
  }
  /** `cut`: a hairstyle was picked in Statue. Until then every body starts without hair. */
  private headOf(h: Partial<Head> | undefined, cut: boolean): Head {
    return { hair: cut && HAIR.includes(h?.hair as Hair) ? h!.hair! : BARE.hair, tone: h?.tone && h.tone in TONES ? h.tone : BARE.tone, beard: h?.beard === true, glasses: GLASSES.includes(h?.glasses as Glasses) ? h!.glasses! : BARE.glasses, face: Array.isArray(h?.face) && h.face.length === 1404 && h.face.every(Number.isFinite) ? h.face : null, skin: isPrint(h?.skin) ? h!.skin! : null, side: Array.isArray(h?.face) && isSide(h?.side) ? h!.side! : null };
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.p)); } catch { /* storage blocked */ } }
  get mobile() { return innerWidth < 900; } get ref(): Reference { return this.p.ref === 'top' ? { mode: 'top' } : { mode: 'target', goals: this.p.goals }; } get n() { return this.S.weeks.length; }
  setData(d: Dataset) { this.ds = d; this.picks = null; this.ses = false; this.st.solid = null; this.allTop = top(counts(series(d, periodOf('all', d)))); this.mon = months(d); if (this.mon.length < 2 && this.span === 'mon') this.span = 'c12'; else if (this.mon.length > 1 && this.span === 'c12' && !this.sel.length) this.span = 'mon'; this.sel = []; this.cmpAt = ''; this.wk = weekOf(this); this.setPeriod(this.period); }
  setPeriod(k: PeriodKey) { this.period = k; this.S = series(this.ds, periodOf(k, this.ds)); this.full = counts(this.S); this.topTotal = top(this.full); this.week = this.n - 1; this.finds = findings(this.ds, this.S.period); this.stop(); }
  periodName(k: PeriodKey = this.period) { const y = new Date().getFullYear(); return k === 'y0' ? String(y) : k === 'y1' ? String(y - 1) : t(k === '12m' ? 'y12' : k === '12w' ? 'w12' : 'all'); }
  levelsAt(i = this.week) { return levels(counts(this.S, 0, i), this.ref, clay(this.topTotal, this.allTop), i + 1); }

  async boot() {
    const root = $('#app'); root.innerHTML = `<div id="poster" aria-hidden="true"></div><canvas id="gl" aria-hidden="true"></canvas><svg id="lines" aria-hidden="true"></svg><div id="stage"></div><div id="calls"></div><div id="ui"></div>`;
    document.addEventListener('click', e => this.click(e)); document.addEventListener('input', e => this.input(e)); document.addEventListener('change', e => this.change(e)); document.addEventListener('toggle', e => { const d = e.target as HTMLDetailsElement; if (d.classList?.contains('goals')) this.goalsOpen = d.open; }, true); addEventListener('hashchange', () => { this.ask(false); this.go(); }); document.addEventListener('visibilitychange', () => void this.refresh()); addEventListener('beforeinstallprompt', e => { e.preventDefault(); this.inst = e as App['inst']; const f = $('[data-foot]'); if (f && this.route !== 'home') f.outerHTML = this.foot(); }); addEventListener('resize', () => { this.layout(0); this.posterFit(); this.caps(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#ask')) this.ask(false); else if ($('#who')) { if (this.p.chose) this.who(); } else if (this.story) location.hash = '#/body'; else if (document.body.classList.contains('open')) this.open(false); else if (['muscle', 'head', 'found', 'week'].includes(this.route)) location.hash = '#/body'; else if (this.pair) this.pickMonth(-1); } });
    this.setData(demo(this.p.lang)); this.who(); try { this.v = new Viewer($<HTMLCanvasElement>('#gl')); } catch { this.v = null; }
    const q = new URLSearchParams(location.search).get('connect'); if (q) { history.replaceState(null, '', location.pathname + location.hash); if (q === 'soon' || q === 'declined' || q === 'failed') this.toast(t(`c_${q}`)); else if (q === 'elsewhere') this.ask(true, t('c_elsewhere')); try { if (q === 'ok') localStorage.setItem(LINK, '1'); else localStorage.removeItem(LINK); } catch { /* ignore */ } }
    this.go();
    if (this.v) {
      const v = this.v; v.onFrame = () => this.callouts(); v.onPick = this.pickHandler; v.onSlot = i => this.pickMonth(i);
      try { await v.load(this.p.sex, this.p.head).catch(() => v.load(this.p.sex, this.p.head = { ...BARE })); v.bodies.forEach(b => b.setLook(this.p.look, true)); this.go(true); if (this.route === 'home') this.play(true); } catch { this.toast(t('noModel')); }
    }
    let linked = q === 'ok'; try { linked ||= !q && localStorage.getItem(LINK) === '1'; } catch { /* ignore */ } if (linked) await this.fetchHevy();
  }
  pickHandler = (z: string | null) => { if (this.route !== 'body' && this.route !== 'muscle') return; if (z && isGroup(z)) location.hash = '#/body/' + z; else if (this.route === 'muscle') location.hash = '#/body'; };
  async fetchHevy() {
    const el = document.createElement('div'); el.id = 'load'; el.setAttribute('role', 'status'); el.innerHTML = `<b class="num">0</b><p>${t('loading')}</p><div class="prg"><i style="width:0"></i></div>`; document.body.append(el);
    try { const d = await loadHevy(f => { el.querySelector('b')!.textContent = String(Math.round(f * 100)); (el.querySelector('i') as HTMLElement).style.width = `${f * 100}%`; }); el.remove(); this.at = Date.now(); this.vacant = !d.workouts.length; if (this.vacant) { this.go(true); this.toast(t('vacant'), undefined, 12000); return; } this.meet(d); this.setData(d); if (this.route === 'home') location.hash = '#/body'; else this.go(true); if (this.v?.bodies[0].mesh) this.play(true); }
    catch (e) { el.remove(); if (e instanceof AuthError) { try { localStorage.removeItem(LINK); } catch { /* ignore */ } this.toast(t('authFail')); } else this.toast(t('netFail'), () => this.fetchHevy()); }
  }
  /** remember the newest session, to show next time what came since */
  private meet(d: Dataset) { let s = 0; try { s = Number(localStorage.getItem(SEEN)) || 0; localStorage.setItem(SEEN, String(d.workouts[0]?.t ?? 0)); } catch { /* storage blocked */ } this.seen = s; }
  /** back on the page after a while: read Hevy again without a word, speak only if there is something new */
  private async refresh() {
    if (document.hidden || this.vacant || this.ds.demo || !CALM.has(this.route) || Date.now() - this.at < STALE) return; this.at = Date.now();
    try { const was = this.ds.workouts, d = await loadHevy(() => {}), ids = new Set(was.map(w => w.id)), n = d.workouts.filter(w => !ids.has(w.id)).length; if (!CALM.has(this.route) || (!n && d.workouts.length === was.length)) return; this.meet(d); this.setData(d); this.render(); this.scene(); if (n) this.toast(t('upd', { n: nSes(n) })); } catch { /* the next visit will tell */ }
  }
  /** Hevy does not share the sex of its users: ask at the first visit, then on demand from the header. */
  who(again = false) {
    $('#who')?.remove(); const ui = $('#ui'); ui.inert = false; if (this.route === 'privacy' || this.p.chose && !again) return; const e = document.createElement('div'); e.id = 'who'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-labelledby', 'whoT');
    e.innerHTML = `<h2 id="whoT">${t('whoT')}</h2><div>${(['male', 'female'] as const).map(s => `<button data-a="who" data-v="${s}"${this.p.chose ? ` aria-pressed="${s === this.p.sex}"` : ''}><img src="/who-${s}.webp" alt="" width="300" height="600"><b>${t(s)}</b></button>`).join('')}</div><p class="note">${t('whoX')}</p>`;
    document.body.append(e); ui.inert = true; e.querySelector('button')!.focus({ preventScroll: true });
  }
  /** Before leaving for Hevy: what is read, why, who gets it and how to stop. */
  ask(on = true, why = '') {
    const was = $('#ask'), ui = $('#ui'); if (!on) { if (was) { was.remove(); ui.inert = !!$('#who'); $<HTMLElement>('[data-a=connect]')?.focus({ preventScroll: true }); } return; } if (was) return;
    const e = document.createElement('div'); e.id = 'ask'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-labelledby', 'askT');
    e.innerHTML = `<i data-a="askx"></i><div><h2 id="askT">${t('connect')}</h2>${why ? `<p class="why" role="status">${why}</p>` : ''}<dl>${(['askR', 'askW', 'askG', 'askC'] as const).map(k => `<dt>${t(k)}</dt><dd>${t(`${k}1`)}</dd>`).join('')}</dl><p class="note">${t('askN')} <a class="link" style="min-height:0" href="#/privacy" data-a="askx">${t('privacy')}</a></p><div class="go"><a class="btn pri" href="/api/oauth/start">${t('askGo')}</a><button class="btn" data-a="askx">${t('askNo')}</button></div></div>`;
    document.body.append(e); ui.inert = true; $<HTMLElement>('#ask .pri')!.focus({ preventScroll: true });
  }
  async setSex(x: Sex) { const p = this.p, s = this.st; p.sex = x; p.chose = true; this.save(); this.who(); if (s.solid) { s.solid = null; this.unmount(); } this.render(); try { await this.v?.load(p.sex, p.head); this.scene(); } catch { this.toast(t('noModel')); } }
  /** hair, colour, beard, glasses or face: saved, then shown on both bodies */
  async setHead(x: Partial<Head>) { const p = this.p, was = p.head, s = this.st; p.head = { ...was, ...x }; if (s.solid) { s.solid = null; this.unmount(); } try { await this.v?.load(p.sex, p.head); this.save(); this.scene(); return true; } catch (e) { console.error(e); p.head = was; this.toast(t('hdErr')); if (this.route === 'head' || this.route === 'statue') this.render(); return false; } }
  private reading = false; private faceMsg: Key | null = null; private faced: Hair | null = null; private front = false; /** Statue: camera on the face */ private near = false;
  private cam: { close(): void } | null = null;
  /** guided pictures; the window stays open between the front and the side */
  async film(first: 'front' | 'side') {
    if (this.cam || this.reading || this.st.busy) return; const here = this.route; let C; try { C = await import('./camera'); } catch (e) { console.error(e); this.toast(t('f_model')); return; } if (this.cam || this.route !== here) return; this.faceMsg = null;
    this.cam = new C.Camera({ front: c => this.readFace(c), side: async side => { this.front = false; const ok = await this.setHead({ side }); if (ok) { this.faceMsg = 'hdSideDone'; this.turned = true; if (this.route === 'statue') this.near = true; this.scene(); } return ok; }, closed: () => { this.cam = null; if (this.route === 'head' || this.route === 'statue') { this.render(); this.scene(); $<HTMLElement>('[data-face]')?.scrollIntoView({ block: 'nearest' }); $<HTMLElement>(first === 'side' ? '[data-a=filmside]' : '[data-a=film]')?.focus({ preventScroll: true }); } } }, first, C.canFilm());
  }
  private turned = false;
  private async readFace(c: HTMLCanvasElement): Promise<Key | null> {
    this.reading = true; let m: Key | null = null;
    try { const { likeness } = await import('../face/photo'), { face, skin } = await likeness(c); this.front = true; this.turned = false; if (this.route === 'statue') this.near = true; if (!await this.setHead({ face, skin, side: null })) m = 'f_model'; } catch (e) { const w = (e as { why?: string }).why; if (!w) console.error(e); m = `f_${w ?? 'model'}` as Key; }
    this.reading = false; this.faceMsg = m ? null : 'hdDone'; return m;
  }
  toast(s: string, retry?: () => void, ms = 6000) { $('#toast')?.remove(); const e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); e.textContent = s; if (retry) { const b = document.createElement('button'); b.textContent = t('retry'); b.style.cssText = 'margin-left:12px;text-decoration:underline;min-height:32px'; b.onclick = () => { e.remove(); retry(); }; e.append(b); } document.body.append(e); setTimeout(() => e.remove(), retry ? 15000 : ms); }

  /* ---------- routing ---------- */
  go(first = false) {
    const [, a = '', b = ''] = location.hash.split('/'), r: Route = a === 'body' ? (isGroup(b) ? 'muscle' : 'body') : (['head', 'found', 'week', 'story', 'statue', 'next', 'compare', 'privacy'] as const).find(x => x === a) ?? 'home', was = this.route; this.route = r; this.g = r === 'muscle' ? b as Group : null; this.fi = Math.max(0, (Number(b) || 1) - 1); if (r === 'compare' && was !== r) this.sel = []; if (r === 'week' && was !== r) this.wkOn = this.v?.reduced.matches ?? true;
    if (was === 'story' && r !== 'story') { this.story?.stop(); this.story = null; } if (r !== was) { if ($('#shot')) this.shot(false); this.cam?.close(); this.turned = false; this.faceMsg = null; this.faced = null; this.near = false; this.open(false); if (r !== 'muscle' && r !== 'body') this.stop(); if (was === 'home') { this.stop(); this.week = this.n - 1; } }
    if (r !== was || first) { document.body.className = `r-${r}`; } if (r === 'next' && !this.picks) this.remake();
    if (r === 'home' && was !== 'home') { this.period = '12m'; if (!this.ds.demo) this.setData(this.ds); }
    this.render(); this.scene(first ? 0 : 380); if (r === 'week' && !this.wkOn) { this.v?.bodies[0].mesh && this.v.bodies[0].setValues(this.wkLevels(), true); clearTimeout(this.wkT); this.wkT = window.setTimeout(() => { if (this.route === 'week') this.weekTo(true); }, 900); } if (r === 'story' && this.v?.bodies[0].mesh && !this.story) { this.story = new Story(this); }
    if (r !== was && !first) { const h = $('#panel h2, #doc h1'); if (h) { h.setAttribute('tabindex', '-1'); (h as HTMLElement).focus({ preventScroll: true }); (h as HTMLElement).style.outline = 'none'; } }
    if (!this.p.chose && (r === 'privacy' || !$('#who'))) this.who(); // the privacy page opens for anyone, before any question
  }
  /** what the 3D shows on each screen */
  scene(ms = 380) {
    const v = this.v; if (!v?.bodies[0].mesh) return; const [A, B] = v.bodies, r = this.route, look: Look = r === 'statue' ? this.st.fin : this.p.look; v.zoom = 1; const near = r === 'statue' && this.near, solid = r === 'statue' && this.st.solid; v.spin = r === 'home' ? 0.32 : r === 'statue' && !near ? 0.25 : 0; v.studio.portrait(r === 'head' ? 0.55 : near ? 0.1 : 0);
    A.setLook(look); B.setLook(look); const f = r === 'found' ? this.finds[this.fi] : null; A.select(f ? f.g : this.g); B.select(null); A.setGrid(r === 'compare' && this.grid ? monthLevels(this.mon) : null, v.reduced.matches); A.setSculpt(this.sculpt || r !== 'body' && r !== 'muscle'); B.setSculpt(true);
    if (r !== 'statue' || !this.st.solid) this.unmount();
    if (r === 'compare' && this.grid) { v.spin = 0.22; } else if (r === 'week') A.setValues(this.wkLevels()); else if (r === 'found') A.setValues(this.levelsAt(this.n - 1)); else if (r === 'compare') { const c = this.cmp(); A.setValues(c.la); B.setValues(c.lb); } else if (r === 'next') A.setValues(this.nextLevels()); else if (r === 'statue' || r === 'head') { A.setValues(this.levelsAt(this.n - 1)); } else A.setValues(this.levelsAt());
    this.layout(ms); if (r === 'story') return; if (r === 'muscle') this.focus(this.g!, ms); else if (f && f.g.length === 1) this.focus(f.g[0], ms); else if (r === 'head' || near) { const b = solid ? 1.9 : v.bodies[0].data.height, w = this.p.head, big = w.hair === 'long' || w.hair === 'ponytail' || w.hair === 'locks', m = this.p.sex === 'male', turn = this.faced !== w.hair; this.faced = w.hair; const front = this.front; this.front = false; v.move({ yaw: this.turned ? 1.05 : front || near ? 0.3 : turn ? (w.hair === 'ponytail' ? 0.95 : 0.5) : v.cam.yaw, pitch: 0.04, x: 0, y: b - (big ? 0.15 : 0.105) + (w.hair === 'bun' || w.hair === 'afro' ? 0.03 : 0), z: m ? -0.06 : -0.035, vis: big ? 0.56 : 0.48 }, ms); } else if (r === 'home') v.move({ yaw: ms ? v.cam.yaw : 0.45, pitch: 0.03, y: 0.92, x: 0, vis: 2.12 }, ms); else v.move({ yaw: r === 'body' && this.mobile && this.back || r === 'week' && this.mobile && this.weekBack() ? Math.PI : r === 'statue' ? 0.5 : r === 'compare' ? 0.35 : r === 'next' && this.mobile && this.lateBack() ? Math.PI : 0, pitch: r === 'statue' ? 0.08 : 0.02, y: r === 'statue' ? 0.95 : 0.92, x: 0, vis: r === 'statue' ? 2.25 : 2.1 }, ms);
  }
  focus(g: Group, ms = 400) { const v = this.v!, a = v.bodies[0].anchor(g); if (!a) return; const yaw = Math.atan2(a.n.x, a.n.z), y = Math.min(1.5, Math.max(0.45, a.p.y)); v.move({ yaw: Math.abs(yaw) > 1.7 ? Math.sign(yaw) * 2.75 : yaw * 0.55 + 0.12, pitch: 0.05, y, x: 0, vis: 1.15 }, ms); }
  layout(ms = 380) {
    const v = this.v; if (!v) return; const e = $('#stage').getBoundingClientRect(), W = innerWidth, H = innerHeight, m = this.mobile, r = this.route, x = e.left, y = e.top, w = e.width, h = e.height; let s: Slot[];
    if (r === 'home') s = m ? [{ body: 0, yaw: 0, rect: [W * 0.17, 128, W * 0.92, H * 0.55] }, { body: 0, yaw: Math.PI, rect: [W, 44, 0, H * 0.64] }] : [{ body: 0, yaw: 0, rect: [W * 0.44, 40, W * 0.48, H - 64] }, { body: 0, yaw: Math.PI, rect: [W, 40, 0, H - 64] }];
    else if (r === 'compare' && this.grid) s = monthSlots(this.mon.length, x, y, w, h);
    else if (r === 'compare') s = [{ body: 0, yaw: 0, rect: [x, y, w / 2, h] }, { body: 1, yaw: 0, rect: [x + w / 2, y, w / 2, h] }];
    else if (r === 'story') s = m ? [{ body: 0, yaw: 0, rect: [0, 72, W, H - 200] }, { body: 0, yaw: Math.PI, rect: [W, 72, 0, H - 200] }] : [{ body: 0, yaw: 0, rect: [0, 0, W, H] }, { body: 0, yaw: Math.PI, rect: [W, 0, 0, H] }];
    else if ((r === 'body' || r === 'next' || r === 'week' || r === 'found' && this.finds[this.fi]?.g.length === 2) && !m) { const k = Math.min(w * 0.36, h * 0.62), c = 24; s = [{ body: 0, yaw: 0, rect: [x + w / 2 - k - c / 2, y, k, h] }, { body: 0, yaw: Math.PI, rect: [x + w / 2 + c / 2, y, k, h] }]; }
    else { const near = r === 'muscle' || r === 'found', k = near && !m ? H - y : near ? h + 16 : h; s = [{ body: 0, yaw: 0, rect: [x, y, w, k] }, { body: 0, yaw: Math.PI, rect: [x + w, y, 0, k] }]; }
    v.layout(s, ms);
  }
  posterText() { const r = this.route, m = this.mobile; if (r === 'home') return `<span class="big" data-fit="home">${t('heroA')}<br>${t('heroB')}<br>${t('heroC')}</span>`; if (r === 'muscle') return `<span class="big" data-fit="w">${muscle(this.g!)}</span>`; if (r === 'week' && !m) return `<span class="big" data-fit="w">${nf(this.wk.sets, 0)}</span>`; if (r === 'body' && !m) return `<span class="big" data-fit="w">${nf(totalSets(this.S), 0)}</span>`; if (r === 'statue') return `<span class="big" data-fit="w">${esc(this.st.name || 'Fonte')}</span>`; return ''; }
  poster(x: string) { $('#poster').innerHTML = x ? `<span class="big" data-fit="story">${esc(x)}</span>` : ''; this.posterFit(); }
  posterFit() {
    const e = $('#poster .big'); if (!e) return; if (e.dataset.fit === 'story') { e.style.cssText = 'font-size:100px'; const k = Math.min((innerWidth - (this.mobile ? 32 : 96)) / e.offsetWidth, innerHeight * 0.62 / e.offsetHeight) * 100; e.style.cssText = `font-size:${k}px;color:#FFF;left:0;right:0;text-align:center;top:${this.mobile ? 88 : 72}px;animation:in .45s var(--ease) both`; return; } const home = e.dataset.fit === 'home', s = $('#stage').getBoundingClientRect(), W = home ? (this.mobile ? innerWidth - 32 : innerWidth * 0.74) : s.width - 48, box = home && !this.mobile ? $('#home')?.getBoundingClientRect().top : 0, H = home ? (box ? Math.max(90, box - 104) : innerHeight * (this.mobile ? 0.4 : 0.58)) : s.height * 0.62; if (home) e.style.lineHeight = getLang() === 'fr' ? '.97' : ''; /* room for the accents */ e.style.fontSize = '100px'; const k = Math.min(W / e.offsetWidth, H / e.offsetHeight) * 100; e.style.fontSize = `${k}px`;
    e.style.left = home ? `${this.mobile ? 16 : 24}px` : `${s.left + (s.width - e.offsetWidth) / 2}px`; e.style.top = home ? `${this.mobile ? 76 : 84}px` : `${s.top + s.height * 0.1}px`; if (home) e.style.color = '#FFF';
  }

  /* ---------- screens ---------- */
  render() {
    document.body.classList.toggle('months', this.route === 'compare' && this.grid); document.body.classList.toggle('early', this.route === 'week' && !this.wkOn); const r = this.route, scroll = $('#panel')?.scrollTop ?? 0, key = `${r}${this.g ?? ''}${r === 'found' ? this.fi : r === 'compare' ? this.pair : ''}`, same = $('#ui').dataset.k === key; $('#ui').dataset.k = key; $('#poster').innerHTML = this.posterText(); this.posterFit(); void document.fonts.ready.then(() => this.posterFit()); $('#calls').innerHTML = ''; $('#lines').innerHTML = ''; this.calls.clear(); this.callSet = '';
    const link = (h: Route, k: Key) => `<a href="#/${h}"${r === h || (h === 'body' && (r === 'muscle' || r === 'found' || r === 'week')) || (h === 'statue' && r === 'head') ? ' aria-current="page"' : ''}>${t(k)}</a>`;
    const other = this.p.lang === 'fr' ? 'en' : 'fr';
    const head = r === 'story' && this.v ? '' : `<header><a class="logo" href="#/" aria-label="Fonte">Fonte</a>${r === 'home' && this.mobile ? '' : `<nav aria-label="Fonte">${link('body', 'body')}${link('story', 'story')}${link('statue', 'statue')}${link('next', 'next')}${link('compare', 'compare')}</nav>`}<span class="sp"></span>${this.ds.demo && r !== 'home' ? `<span class="tag">${t(this.mobile ? 'demoShort' : 'demoTag')}</span>` : ''}${r === 'privacy' ? '' : `<button class="tb" data-a="whoask" aria-haspopup="dialog" aria-label="${t('whoB', { m: t(this.p.sex) })}"><span class="chip">${t(this.p.sex)}</span></button>`}<button class="tb" data-a="lang" data-v="${other}" lang="${other}" aria-label="${other === 'fr' ? 'Français' : 'English'}">${other.toUpperCase()}</button></header>`;
    let main = '';
    if (r === 'home') main = `<main id="home"><h1 class="sr">Fonte. ${t('tag')}</h1><p>${t('pitch')}</p><div class="go">${this.connectBtn('pri')}<a class="btn" href="#/body">${t('demo')}</a></div><p class="note">${t('readonly')} <a class="link" style="min-height:0" href="#/privacy">${t('privacy')}</a></p></main>${this.ds.demo ? `<div id="wk"><b class="num" data-wk>1</b><div class="muted">${t('week')}, ${t('demoTag').toLowerCase()}</div></div>` : ''}`;
    else if (r === 'privacy') main = `<main id="doc">${privacy(getLang(), this.ds.demo ? this.connectBtn('pri') : `<button class="btn" data-a="logout">${t('disconnect')}</button>`)}</main>`;
    else if (r !== 'story') main = `<main id="panel"><button id="grip" data-a="open" aria-label="${t('more')}" aria-expanded="${document.body.classList.contains('open')}"></button>${r === 'body' ? this.dock() + this.bodyPanel() : r === 'muscle' ? this.musclePanel(this.g!) : r === 'head' ? this.headPanel() : r === 'found' ? foundPanel(this) : r === 'week' ? weekPanel(this) : r === 'statue' ? this.statuePanel() : r === 'next' ? this.nextPanel() : this.comparePanel()}${this.foot()}</main>`;
    else main = this.v ? `<main id="story"></main>` : `<main id="panel"><h2 style="margin:32px 0 16px">${t('story')}</h2><p class="sec">${t('noGLs')}</p><a class="btn" href="#/body">${t('body')}</a></main>`;
    $('#ui').innerHTML = head + main; if (same && $('#panel')) $('#panel').scrollTop = scroll; if (r === 'home') this.posterFit(); if (r === 'head' && this.mobile) { const l = $('.tiles'), b = $('.tiles [aria-pressed=true]'); if (l && b) l.scrollLeft = b.offsetLeft - (l.clientWidth - b.offsetWidth) / 2; } if (!this.v && r !== 'home' && r !== 'privacy' && r !== 'story' && $('#stage')) { $('#poster').innerHTML = `<p style="position:absolute;left:24px;top:96px;max-width:320px">${t('noGL')}</p>`; } this.tick();
  }
  connectBtn(c = '') { return `<a class="btn ${c}" href="/api/oauth/start" data-a="connect">${t('connect')}</a>`; }
  foot() { return `<div class="sec" data-foot><p class="note">${t('notReal')}</p>${this.ds.demo ? `<div style="margin:12px 0">${this.vacant ? `<p class="note" style="margin-bottom:8px">${t('vacant')}</p><button class="link" data-a="logout">${t('disconnect')}</button>` : this.connectBtn()}</div>` : `<button class="link" data-a="logout">${t('disconnect')}</button><br>`}<a class="link" href="#/privacy">${t('privacy')}</a>${this.inst ? `<br><button class="link" data-a="install">${t('inst')}</button>` : ''}</div>`; }
  seg(a: string, cur: string, o: [string, string][], label: string) { return `<div class="seg" role="group" aria-label="${label}">${o.map(([v, l]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`; }
  dock() {
    const w = this.S.weeks, mx = Math.max(1, ...this.S.sets), n = w.length, W = 1000, bw = W / n; let mo = '', last = -99; w.forEach((m, i) => { const d = new Date(m); if ((i === 0 || d.getDate() <= 7) && (i - last) * (this.mobile ? 340 : 620) / n > 34) { mo += `<span style="left:${(i / n) * 100}%">${month(m)}</span>`; last = i; } });
    return `<section id="dock" aria-label="${t('timeline')}"><div class="tot"><b class="num" data-total></b><div class="muted" data-when></div></div><div class="tl"><svg viewBox="0 0 ${W} 64" preserveAspectRatio="none" aria-hidden="true">${this.S.sets.map((s, i) => `<rect data-b x="${(i * bw + bw * 0.12).toFixed(1)}" width="${(bw * 0.76).toFixed(1)}" y="${(64 - Math.max(2, (s / mx) * 64)).toFixed(1)}" height="${Math.max(2, (s / mx) * 64).toFixed(1)}"/>`).join('')}</svg><div class="mo">${mo}</div><input type="range" min="0" max="${n - 1}" step="1" value="${this.week}" data-a="week" aria-label="${t('timeline')}"></div><div class="ctl"><button class="pl" data-a="play" aria-label="${t('play')}">${ICON.play}</button>${this.seg('sculpt', this.sculpt ? '1' : '0', [['0', t('neutral')], ['1', t('sculpted')]], t('shape'))}</div></section>`;
  }
  sexSeg() { return this.seg('sex', this.p.sex, [['male', t('male')], ['female', t('female')]], t('model')); }
  /** the body, the story and the statue all follow this period */
  perSel() {
    const y = new Date().getFullYear(), years = this.ds.workouts.some(w => new Date(w.t).getFullYear() < y), ses = this.S.sessions.reduce((a, b) => a + b, 0), o: [PeriodKey, string][] = [['12m', t('y12')], ['y0', String(y)], ...(years ? [['y1', String(y - 1)] as [PeriodKey, string]] : []), ['12w', t('w12')], ['all', t('all')]];
    return `<label class="lbl" for="per">${t('period')}</label><select class="sel" id="per" data-a="period">${o.map(([k, l]) => `<option value="${k}"${k === this.period ? ' selected' : ''}>${l}</option>`).join('')}</select><p class="note" style="margin-top:8px">${ses ? `${nSes(ses)}, ${nSets(Math.round(totalSets(this.S) / this.n * 10) / 10)} ${t('perWeek')}.${this.S.loose ? ` ${t('loose', { n: nSets(this.S.loose) })}` : ''}` : t('empty')}</p>`;
  }
  bodyPanel() {
    const c = this.full, L = late(this.ds, this.p.goals).slice(0, 3), ses = this.S.sessions.reduce((a, b) => a + b, 0);
    return `<div class="sec" style="border-top:0">${this.perSel()}</div>${lastCard(this)}${list(this)}
    ${ses && L.length ? `<div class="sec"><div class="behind"><b>${t('behind', { m: L.map(x => muscle(x.g)).join(', ') })}</b><p class="note">${t('behindX')}</p><a class="link" href="#/next">${t('behindGo')}</a></div></div>` : ''}
    <div class="sec"><h2 class="sr">${t('muscles')}</h2><ul class="mus">${ranked(c).map(g => `<li><button data-a="mus" data-v="${g}"><span class="nm">${muscle(g)}</span><span class="bar"><i></i></span><span class="v"></span></button></li>`).join('')}</ul></div>
    <div class="sec"><h3>${t('ref')}</h3>${this.seg('ref', this.p.ref, [['top', t('refTop')], ['target', t('refTarget')]], t('ref'))}<p class="note" style="margin-top:12px">${this.p.ref === 'top' ? t('refTopX') : t('refTargetX', { n: SCALE })}</p>${this.p.ref === 'target' ? this.goalsBox() : ''}</div>
    <div class="sec"><h3>${t('look')}</h3><div style="display:grid;gap:8px">${this.sexSeg()}${this.seg('look', this.p.look, [['athlete', t('athlete')], ['anatomy', t('anatomy')]], t('style'))}</div></div>
    <div class="sec"><h3>${t('count')}</h3><p class="note">${t('countX')}${this.ds.warmups ? ` ${t('left', { n: nf(this.ds.warmups) })}` : ''}${this.ds.unmatched ? ` ${t('unmatched', { n: nf(this.ds.unmatched) })}` : ''}</p></div>`;
  }
  goalStep(g: Group) { const v = this.p.goals[g]; return `<span class="step"><button data-a="goal" data-g="${g}" data-v="-1" aria-label="${muscle(g)} −1"${v ? '' : ' disabled'}>−</button><b aria-live="polite"${v ? '' : ` aria-label="${t('gNo')}"`}>${v || '–'}</b><button data-a="goal" data-g="${g}" data-v="1" aria-label="${muscle(g)} +1"${v < MAX_GOAL ? '' : ' disabled'}>+</button></span>`; }
  /** one weekly goal per muscle, folded by default */
  goalsBox() { return `<details class="goals"${this.goalsOpen ? ' open' : ''}><summary>${t('gEdit')}</summary><p class="note">${t('gX')}</p><ul>${GROUPS.map(g => `<li><span>${muscle(g)}</span>${this.goalStep(g)}</li>`).join('')}</ul><button class="link" data-a="greset">${t('gReset')}</button></details>`; }
  remake() { this.picks = nextSession(this.ds, this.p.goals, this.p.mins, undefined, this.p.lang === 'fr'); }
  kg(k: number) { const l = this.ds.unit === 'lbs'; return `${nf(l ? Math.round(k * 2.20462 * 2) / 2 : k)} ${l ? 'lb' : 'kg'}`; }
  setTxt(s: SetEntry) { return s.kg ? `${this.kg(s.kg)} × ${s.reps ?? 0}` : `${s.reps ?? 0} ${t('reps')}`; }
  musclePanel(g: Group) {
    const c = this.full[g], k = GROUPS.indexOf(g), goal = this.p.goals[g], ex = exercises(this.ds, g, this.S.period), wk = this.S.weeks.map((_, i) => this.S.direct[i][k] + this.S.assist[i][k] / 2), mx = Math.max(1, goal, ...wk), n = wk.length, sm = wk.map((_, i) => { const a = wk.slice(Math.max(0, i - 3), i + 1); return a.reduce((x, y) => x + y, 0) / a.length; });
    const row = (e: (typeof ex)[number]) => `<div class="exo"><span>${esc(e.name)}</span><b class="num">${nf(e.sets)}</b><span class="note">${e.best ? `${t('best')} ${this.setTxt(e.best)}, ` : ''}${day(e.last)}</span></div>`, a = ex.filter(e => !e.assist), b = ex.filter(e => e.assist);
    return `<div class="sec" style="border-top:0;padding-top:8px"><a class="link" href="#/body">${t('back')}</a><div class="between"><h2>${muscle(g)}</h2><b class="num" style="font-size:56px">${nf(c.total)}</b></div><p class="note">${this.periodName()}. ${nf(c.direct)} ${t('direct')}, ${nf(c.assist)} ${t('assist')}.</p></div>
    <div class="sec between"><span class="muted">${t('lastT')}</span><b style="font-weight:500">${ago(lastTrained(this.ds, g))}</b></div>
    <div class="sec"><div class="between"><span>${t('nGoal')}</span>${this.goalStep(g)}</div><p class="note">${t('gNow', { n: nSets(Math.round(recent(this.ds)[g] * 10) / 10) })}</p></div>
    <div class="sec"><div class="between"><h3>${t('weekly')}</h3><span class="muted">${nf(c.total / n)} ${t('perWeek')}</span></div><svg viewBox="0 0 332 96" width="100%" role="img" aria-label="${t('weekly')}: ${nf(c.total / n)}, max ${nf(mx)}"><text x="0" y="10" fill="#8E949A" font-size="12">${nf(mx)}</text><path d="M0 95.5h332" stroke="#2C2C2E"/>${wk.map((v, i) => `<rect x="${(i * 332 / n + 0.6).toFixed(1)}" width="${Math.max(1, 332 / n - 1.6).toFixed(1)}" y="${(95 - v / mx * 78).toFixed(1)}" height="${(v / mx * 78).toFixed(1)}" fill="#3A3A3C"/>`).join('')}<path d="${sm.map((v, i) => `${i ? 'L' : 'M'}${((i + 0.5) * 332 / n).toFixed(1)} ${(95 - v / mx * 78).toFixed(1)}`).join('')}" fill="none" stroke="#008CFF" stroke-width="2" stroke-linejoin="round"/>${goal ? `<path d="M0 ${(95 - goal / mx * 78).toFixed(1)}h332" stroke="#C9CCD0" stroke-dasharray="4 4"/><text x="332" y="${(95 - goal / mx * 78 - 5).toFixed(1)}" text-anchor="end" fill="#C9CCD0" stroke="#000" stroke-width="3" paint-order="stroke" font-size="12">${t('gLine')} ${goal}</text>` : ''}</svg><div class="between note"><span>${day(this.S.weeks[0], true)}</span><span>${this.p.lang === 'fr' ? 'moyenne sur 4 semaines' : '4-week average'}</span><span>${day(this.S.period.to - 1)}</span></div></div>${curve(this, g)}
    <div class="sec"><h3>${t('exos')}</h3>${ex.length ? '' : `<p class="note">${t('noEx')}</p>`}${a.map(row).join('')}${b.length ? `<h3 style="margin-top:24px">${t('asSecond')}</h3>${b.map(row).join('')}` : ''}${ex.some(e => e.jump) ? `<p class="note" style="margin-top:12px">${t('jump')} (+${Math.round((JUMP - 1) * 100)} %)</p>` : ''}</div>`;
  }
  /** photo of the face: same block on Statue, where it comes first, and on the head screen */
  faceBox(first: boolean) {
    const h = this.p.head, b = this.reading, off = b || this.st.busy;
    const d = off ? ' disabled' : '', main = first && !h.face;
    return `<div class="sec${first ? ' you' : ''}" data-face><h3>${t(first ? 'hdT' : 'hdFace')}</h3><p style="font-size:${first ? 16 : 14}px;color:#C9CCD0">${t(h.side ? 'hdBoth' : h.face ? 'hdYours' : 'hdYou')}</p><button class="btn w${main ? ' pri' : ''}" style="margin-top:14px" data-a="film"${d}>${main && !b ? CAM : ''}${t(b ? 'hdBusy' : h.face ? 'hdAgain' : 'hdPick')}</button><p role="status"${this.faceMsg ? ' style="margin-top:10px"' : ''}>${this.faceMsg ? t(this.faceMsg) : ''}</p>
    ${h.face ? `<button class="btn w${h.side ? '' : ' pri'}" style="margin-top:8px" data-a="filmside"${d}>${t(h.side ? 'hdSideAgain' : 'hdSide')}</button>` : ''}
    ${first ? `<a class="btn w" style="margin-top:8px" href="#/head">${t('hdGo')}</a>${h.face || h.hair !== 'none' || this.near ? `<div style="margin-top:16px"><span class="lbl">${t('hdView')}</span>${this.seg('near', this.near ? '1' : '0', [['0', t('hdWhole')], ['1', t('hdNear')]], t('hdView'))}</div>` : ''}` : ''}${h.face ? `<button class="link" data-a="faceoff"${off ? ' disabled' : ''}>${t('hdOff')}</button>` : ''}<p class="note" style="margin-top:${h.face ? 4 : 12}px">${t('hdTips')}</p><p class="note" style="margin-top:8px">${t('hdPriv')}</p></div>`;
  }
  headPanel() {
    const h = this.p.head, s = this.p.sex, tile = (x: Hair) => `<button data-a="hair" data-v="${x}" aria-pressed="${x === h.hair}"><img src="/hair/${s}-${x}.webp" alt="" width="96" height="96" loading="lazy"><span>${t(`h_${x}`)}</span></button>`;
    return `<div class="sec hd"><a class="link" href="#/statue">${t('statue')}</a><h2>${t('hdT')}</h2><p class="note" style="margin-top:10px">${t('hdX')}</p></div>
    <div class="sec"><span class="lbl">${t('hdHair')}</span><div class="tiles" role="group" aria-label="${t('hdHair')}">${HAIR.map(tile).join('')}</div><span class="lbl" style="margin-top:16px">${t('hdTone')}</span><div class="tones" role="group" aria-label="${t('hdTone')}">${(Object.keys(TONES) as Tone[]).map(x => `<button data-a="tone" data-v="${x}" aria-pressed="${x === h.tone}"><i style="background:${TONES[x]}"></i>${t(`c_${x}`)}</button>`).join('')}</div></div>
    ${this.faceBox(false)}
    <div class="sec" style="display:grid;gap:16px"><div><span class="lbl">${t('model')}</span>${this.sexSeg()}</div><div><span class="lbl">${t('hdSpecs')}</span>${this.seg('specs', h.glasses, [['none', t('without')], ['square', t('g_square')], ['round', t('g_round')]], t('hdSpecs'))}${h.glasses === 'none' ? '' : `<p class="note" style="margin-top:8px">${t('hdPrint')}</p>`}</div><div><span class="lbl">${t('hdBeard')}</span>${this.seg('beard', h.beard ? '1' : '0', [['0', t('without')], ['1', t('with')]], t('hdBeard'))}</div></div>
    <div class="sec"><a class="btn pri w" href="#/statue">${t('hdStatue')}</a></div>`;
  }
  statuePanel() {
    const s = this.st, q = s.solid?.report, ok = q?.watertight && q.parts === 1, d = s.busy ? ' disabled' : '';
    return `<div class="sec" style="border-top:0"><h2>${t('stT')}</h2><p style="margin-top:10px;color:#C9CCD0">${t('stX')}</p></div>
    ${this.faceBox(true)}
    <div class="sec">${this.perSel()}<div style="margin-top:16px"><span class="lbl">${t('model')}</span>${this.sexSeg()}</div></div>
    <div class="sec" style="display:grid;gap:16px"><div style="display:grid;grid-template-columns:1fr 96px;gap:12px"><label><span class="lbl">${t('name')}</span><input class="inp" data-a="stname" maxlength="14" autocomplete="off" value="${esc(s.name)}"${d}></label><label><span class="lbl">${t('year')}</span><input class="inp" data-a="styear" maxlength="4" inputmode="numeric" value="${esc(s.year)}"${d}></label></div>
    <div><span class="lbl">${t('height')}</span>${this.seg('sth', s.custom ? 'x' : String(s.h), [['100', '100 mm'], ['150', '150 mm'], ['200', '200 mm'], ['x', t('other')]], t('height'))}${s.custom ? `<label style="display:block;margin-top:12px"><span class="lbl">${t('hCustom', { a: MIN_H, b: MAX_H })}</span><input class="inp" data-a="sthx" inputmode="numeric" maxlength="3" autocomplete="off" aria-describedby="hn" value="${esc(s.hx)}"${d}></label><p class="note" id="hn" aria-live="polite" style="margin-top:6px">${this.hNote()}</p>` : ''}</div><div><span class="lbl">${t('finish')}</span>${this.seg('stfin', s.fin, [['stone', t('stone')], ['bronze', t('bronze')]], t('finish'))}</div>
    ${s.busy ? `<div role="status"><p style="margin-bottom:8px">${t('casting')}</p><div class="prg"><i data-cast style="width:${s.f * 100}%"></i></div></div>` : q ? (ok ? `<button class="btn pri w" data-a="stdl">${t('dl')}</button><button class="btn w" style="margin-top:8px" data-a="stshare">${t('stShare')}</button>` : `<p role="alert">${t('ckBad')}</p><button class="btn w" data-a="cast">${t('again')}</button>`) : `<button class="btn pri w" data-a="cast"${this.hOk() && !this.reading ? '' : ' disabled'}>${t('cast')}</button>`}${s.err ? `<p role="alert">${t('stErr')}</p>` : ''}</div>
    ${q ? `<div class="sec"><ul class="chk"><li><span class="muted">${t('ck1')}</span><b>${ok ? (this.p.lang === 'fr' ? 'oui' : 'yes') : (this.p.lang === 'fr' ? 'non' : 'no')}</b></li><li><span class="muted">${t('ck2')}</span><b>${q.size.map(x => nf(x, 0)).join(' × ')} mm</b></li><li><span class="muted">${t('ck3')}</span><b>${nf(q.thin)} mm</b></li><li><span class="muted">${t('ck4')}</span><b>${nf(q.volume, 0)} cm³</b></li></ul></div>` : ''}
    <div class="sec">${this.p.head.glasses !== 'none' && (s.custom ? Number(s.hx) : s.h) < 200 ? `<p class="note" style="margin-bottom:8px">${t('stSpecs')}</p>` : ''}<p class="note">${t('stTip')}</p><p class="note" style="margin-top:8px">${t('stLic')}</p></div>`;
  }
  hOk() { const s = this.st, n = Number(s.hx); return !s.custom || (/^\d+$/.test(s.hx) && n >= MIN_H && n <= MAX_H); }
  hNote() { const s = this.st; return !this.hOk() ? t('hBad', { a: MIN_H, b: MAX_H }) : s.h > 250 ? t('hTall') : s.h < 100 ? t('hSmall') : ''; }
  nextPanel() {
    if (!this.picks) this.remake(); const p = this.picks!, L = late(this.ds, this.p.goals), own = this.ownTime, P = pace(this.ds);
    return `<div class="sec" style="border-top:0"><h2>${t('nT')}</h2><p class="note" style="margin-top:10px">${t('nX')}</p><div style="margin-top:16px"><span class="lbl">${t('nTime')}</span>${this.seg('time', own ? 'x' : String(this.p.mins), [...TIMES.map(m => [String(m), String(m)] as [string, string]), ['x', t('other')]], t('nTime'))}${own ? `<label style="display:block;margin-top:12px"><span class="lbl">${t('nMin', { a: MIN_T, b: MAX_T })}</span><input class="inp" data-a="timex" inputmode="numeric" maxlength="3" autocomplete="off" aria-describedby="tn" value="${esc(this.timeTxt)}"></label><p class="note" id="tn" aria-live="polite" style="margin-top:6px">${this.timeOk() ? '' : t('hBad', { a: MIN_T, b: MAX_T })}</p>` : ''}</div>${p.length ? `<div style="margin-top:12px">${this.seg('ses', this.ses ? '1' : '0', [['0', t('now')], ['1', t('nWith')]], t('nBody'))}</div>` : ''}</div>
    ${L.length ? `<div class="sec"><div class="between"><h3>${t('nLate')}</h3><span class="note">${t('nOf')}</span></div><ul class="late">${L.map(x => `<li data-late="${x.g}" data-avg="${x.avg}"><span>${muscle(x.g)}</span><span class="lb"><i style="width:${x.avg / x.target * 100}%"></i><i class="b"></i></span><b class="num"></b>${x.rested ? '' : `<span class="note">${t('nTired', { d: ago(Date.now() - x.days! * DAY) })}</span>`}</li>`).join('')}</ul><p class="note key"><i></i>${t('now')}<i class="b"></i>${t('nWith')}</p></div>` : ''}
    <div class="sec">${this.goalsBox()}</div>
    <div class="sec">${L.length ? `<h3>${t('nSes')}</h3>${p.length ? `<p data-sum></p><p class="note">${P.n ? t('nPace', { p: nf(P.per), n: P.n }) : t('nPace0', { p: nf(P.per) })}</p><p class="note" data-skip></p>` : ''}` : ''}${p.length ? p.map((x, i) => this.pick(x, i)).join('') : `<p>${t(!L.length ? 'nNone' : L.some(x => x.rested) ? 'nCut' : 'nWait')}</p>`}</div>${p.length ? `<div class="sec"><button class="btn pri w" data-a="copy">${t('copy')}</button><p class="note" style="margin-top:12px">${t('nRO')}</p><button class="link" data-a="nreset">${t('reset')}</button></div>` : `<div class="sec"><button class="link" data-a="nreset">${t('reset')}</button></div>`}`;
  }
  timeOk() { const n = Number(this.timeTxt); return /^\d+$/.test(this.timeTxt) && n >= MIN_T && n <= MAX_T; }
  pick(x: Pick, i: number) {
    const l = this.ds.unit === 'lbs', w = x.why, last = w.last, kg = x.kg === null ? '' : String(l ? Math.round(x.kg * 2.20462) : x.kg), v = { w: last?.kg ? this.kg(last.kg) : '', r: last?.reps ?? 0, d: ago(w.at) };
    return `<article class="pick"><div class="g"><h3>${muscle(x.group)}</h3><button class="link" data-a="rm" data-v="${i}" aria-label="${t('remove')} ${muscle(x.group)}">${t('remove')}</button></div><select class="sel" data-a="swap" data-v="${i}" aria-label="${t('exercise')}">${x.options.map(o => `<option value="${esc(o.tid)}"${o.tid === x.tid ? ' selected' : ''}>${esc(o.name)}</option>`).join('')}</select>
    <div class="q"><label>${t('sets')}<input type="number" inputmode="numeric" min="1" max="10" value="${x.sets}" data-a="q" data-k="sets" data-v="${i}"></label><label>${t('reps')}<input type="number" inputmode="numeric" min="1" max="50" value="${x.reps}" data-a="q" data-k="reps" data-v="${i}"></label><label>${l ? 'lb' : 'kg'}<input type="number" inputmode="decimal" min="0" step="0.5" value="${kg}" placeholder="–" data-a="q" data-k="kg" data-v="${i}"></label></div>
    <p class="note">${t('nWhy', { m: nSets(Math.round((w.target - w.avg) * 10) / 10) })} ${w.days === null ? t('nNever') : t('nDays', { d: ago(Date.now() - w.days * DAY) })} ${x.fresh ? t('upnew') : `${w.times === 1 ? t('done1') : t('done', { n: w.times })}. ${w.up === 'load' ? t('upload', v) : w.up === 'reps' ? t('upreps', v) : w.up === 'back' ? t(last?.kg ? 'upback' : 'upbackb', v) : t('upbody', v)}`}</p></article>`;
  }
  /** body on the catch-up screen: last 4 weeks against the goal, with or without the proposed session */
  nextLevels() { const r = recent(this.ds), G = this.ses ? gain(this.ds, this.picks ?? []) : null; return Object.fromEntries(GROUPS.map(g => [g, Math.min(1, (r[g] + (G ? G[g] : 0)) / scaleOf(this.p.goals, g))])) as Record<Group, number>; }
  /** on a phone, start from the side where most of the late muscles are */
  lateBack() { const p = this.picks ?? []; return p.filter(k => BACK.includes(k.group)).length * 2 > p.length; }
  /** bars, totals and body follow every change made to the session */
  nextLive() {
    if (this.route !== 'next') return; const p = this.picks!, G = gain(this.ds, p), n = p.reduce((s, k) => s + k.sets, 0), sum = $('[data-sum]'); if (sum) {
      const x = Math.round(n * pace(this.ds).per), out = late(this.ds, this.p.goals).filter(l => l.rested && !p.some(k => k.group === l.g)); sum.textContent = t(p.length === 1 ? 'nSum1' : 'nSum', { m: p.length, n, x });
      $('[data-skip]').textContent = out.length ? t('nSkip', { m: out.map(l => muscle(l.g)).join(', ') }) : x <= this.p.mins - 10 ? t('nFits') : '';
    }
    document.querySelectorAll<HTMLElement>('[data-late]').forEach(e => { const g = e.dataset.late as Group, a = Number(e.dataset.avg), T = this.p.goals[g], w = Math.min(100, a / T * 100), b = e.querySelector<HTMLElement>('i.b')!; b.style.left = `calc(${w}% + 2px)`; b.style.width = `max(0px, calc(${Math.min(100 - w, G[g] / T * 100)}% - 2px))`; e.querySelector('.num')!.innerHTML = `${G[g] ? `${nf(a)} → ${nf(a + G[g])}` : nf(a)}<span class="muted"> / ${T}</span>`; });
    if (this.v?.bodies[0].mesh) { this.v.bodies[0].setValues(this.nextLevels()); this.v.touch(); }
  }
  /** twelve small bodies, or two large ones once two months are picked */
  get pair() { return this.span === 'mon' && this.sel.length === 2; } get grid() { return this.span === 'mon' && this.sel.length < 2 && this.mon.length > 1; }
  pickMonth(i: number) { if (this.route !== 'compare') return; if (i < 0) this.sel = []; else this.sel = this.sel.includes(i) ? this.sel.filter(x => x !== i) : [...this.sel, i].slice(-2).sort((a, b) => a - b); this.open(false); this.render(); this.scene(); (i < 0 || this.pair ? $<HTMLElement>(this.pair ? '[data-a=mall]' : '.mon') : $<HTMLElement>(`.mon[data-v="${i}"]`))?.focus({ preventScroll: true }); }
  wkLevels() { return weekLevels(this, this.wk, this.wkOn); }
  weekTo(on: boolean) { this.wkOn = on; document.body.classList.toggle('early', !on); this.press('wk', on ? '1' : '0'); this.v?.bodies[0].mesh && this.v.bodies[0].setValues(this.wkLevels()); this.v?.touch(); }
  weekBack() { const s = (l: Group[]) => l.reduce((x, g) => x + this.wk.add[g], 0); return s(BACK) > s(FRONT); }
  private cmpAt = ''; private cmpIs!: ReturnType<App['cmpOf']>;
  cmp() { const k = `${this.span}${this.sel}`; if (k !== this.cmpAt) { this.cmpAt = k; this.cmpIs = this.cmpOf(); } return this.cmpIs; }
  private cmpOf() {
    const m = monday(Date.now()), y = new Date().getFullYear(), now = Date.now() + 1, W = this.span === 'c26' ? 26 : 12; const [a, b]: [Period, Period] = this.pair ? [this.mon[this.sel[0]], this.mon[this.sel[1]]] : this.span === 'cy' ? [{ from: new Date(y - 1, 0, 1).getTime(), to: new Date(y, 0, 1).getTime() }, { from: new Date(y, 0, 1).getTime(), to: now }] : [{ from: addWeeks(m, 1 - 2 * W), to: addWeeks(m, 1 - W) }, { from: addWeeks(m, 1 - W), to: now }];
    const A = weekly(this.ds, a), B = weekly(this.ds, b), mx = Math.max(0.01, ...GROUPS.flatMap(g => [A[g], B[g]])), L = (p: Record<Group, number>) => Object.fromEntries(GROUPS.map(g => [g, p[g] / mx]));
    return { a, b, pa: A, pb: B, la: L(A), lb: L(B), empty: !GROUPS.some(g => A[g]) };
  }
  comparePanel() {
    const y0 = new Date().getFullYear(), spans = this.seg('span', this.span, [...(this.mon.length > 1 ? [['mon', t('mSpan')] as [string, string]] : []), ['c12', t('c12')], ['c26', t('c26')], ['cy', `${y0 - 1}/${String(y0).slice(2)}`]], t('period')); if (this.grid) return monthsPanel(this, spans);
    const c = this.cmp(), rows = [...GROUPS].filter(g => c.pa[g] || c.pb[g]).sort((x, y) => (c.pb[y] - c.pa[y]) - (c.pb[x] - c.pa[x])), mx = Math.max(0.1, ...rows.map(g => Math.abs(c.pb[g] - c.pa[g]))), sg = (n: number) => (Math.abs(n) < 0.05 ? '0' : (n > 0 ? '+' : '−') + nf(Math.abs(n))); 
    return `<div class="sec" style="border-top:0">${this.pair ? `<button class="link" data-a="mall">${t('mAll')}</button>` : ''}<h2>${t(this.pair ? 'mTwo' : 'cT')}</h2><div style="margin-top:12px">${spans}</div><p class="note" style="margin-top:10px">${t('cX')}${c.empty ? ` ${t('cNo')}` : ''}</p></div>
    <div class="sec"><ul class="gap"><li class="note"><span></span><span style="text-align:right">${t('before')}</span><span></span><span style="text-align:right">${t('after')}</span><span style="text-align:right">${t('gap')}</span></li>${rows.map(g => { const d = c.pb[g] - c.pa[g], w = Math.abs(d) / mx * 50; return `<li><span>${muscle(g)}</span><b class="num a">${nf(c.pa[g])}</b><span class="dv"><i style="${d >= 0 ? 'left:50%' : 'right:50%'};width:${w}%;background:${d >= 0 ? '#008CFF' : '#8E949A'}"></i></span><b class="num">${nf(c.pb[g])}</b><b class="num">${sg(d)}</b></li>`; }).join('')}</ul></div>${workBox(this, c.a, c.b, c.pa, c.pb)}`;
  }

  /* ---------- live numbers ---------- */
  tick() {
    const r = this.route, c = counts(this.S, 0, this.week), l = this.levelsAt(); const wk = $('[data-wk]'); if (wk) wk.textContent = String(this.week + 1); this.caps(); if (r === 'next') this.nextLive(); if (r === 'compare') return; if (r !== 'body') return;
    $('[data-total]').textContent = nf(totalSets(this.S, 0, this.week), 0); const end = Math.min(addWeeks(this.S.weeks[this.week], 1) - 1, this.S.period.to - 1); $('[data-when]').textContent = `${t('sets')}, ${this.week === this.n - 1 ? this.periodName().toLowerCase() : `${this.p.lang === 'fr' ? 'au' : 'to'} ${day(end)}`}`;
    const inp = $<HTMLInputElement>('.tl input'); inp.value = String(this.week); inp.setAttribute('aria-valuetext', `${day(end)}, ${nSets(totalSets(this.S, 0, this.week))}`); document.querySelectorAll('[data-b]').forEach((e, i) => e.setAttribute('fill', i === this.week ? '#008CFF' : i < this.week ? '#C9CCD0' : '#2C2C2E'));
    const den = Math.max(1, this.topTotal); document.querySelectorAll<HTMLElement>('.mus button').forEach(b => { const g = b.dataset.v as Group, i = b.querySelector('i')!; i.style.width = `${c[g].total / den * 100}%`; i.style.background = hex(l[g]); b.querySelector('.v')!.textContent = nf(c[g].total); });
    const pl = $('.pl'); pl.innerHTML = this.playing ? ICON.pause : ICON.play; pl.setAttribute('aria-label', t(this.playing ? 'pause' : 'play')); this.callText(c, l);
  }
  setWeek(i: number, body = true) { this.week = Math.max(0, Math.min(this.n - 1, i)); if (body) this.v?.bodies[0].mesh && this.v.bodies[0].setValues(this.levelsAt()); this.tick(); this.v?.touch(); }
  play(fromStart = false) { if (this.v?.reduced.matches && fromStart) return; clearInterval(this.timer); this.playing = true; if (fromStart || this.week >= this.n - 1) this.setWeek(0); const ms = Math.max(45, Math.min(180, 7000 / this.n)); this.timer = window.setInterval(() => { if (document.hidden) return; if (this.week >= this.n - 1) { this.stop(); this.tick(); } else this.setWeek(this.week + 1); }, ms); this.tick(); }
  stop() { clearInterval(this.timer); this.playing = false; }

  /* ---------- callouts ---------- */
  private calls = new Map<string, { el: HTMLButtonElement; line: SVGGElement; g: Group; slot: number; left: boolean; y: number }>();
  private callText(c: Counts, l: Record<Group, number>) { const W = this.route === 'week', w = W ? this.wkLevels() : l; for (const k of this.calls.values()) { k.el.querySelector('.n')!.textContent = W ? `+${nf(this.wk.add[k.g])}` : nf(c[k.g].total); k.line.querySelector('circle')!.setAttribute('fill', hex(w[k.g])); } }
  private callSet: string = '';
  callouts() {
    const v = this.v!, r = this.route; if (r !== 'body' && r !== 'week' || !v.slots.length || !v.bodies[0].mesh) { if (this.calls.size) { this.calls.clear(); $('#calls').innerHTML = $('#lines').innerHTML = ''; } this.callSet = ''; return; }
    const m = this.mobile, W = r === 'week', isBack = Math.cos(v.cam.yaw) < 0, set = (W ? 'w' : '') + (m ? (isBack ? 'mb' : 'mf') : 'd' + (isBack ? 'x' : '')), only = (l: Group[]) => W ? l.filter(g => this.wk.add[g] > 0) : l; if (m && !W && this.back !== isBack) { this.back = isBack; }
    if (set !== this.callSet || !this.calls.size && !W) {
      this.callSet = set; this.calls.clear(); $('#calls').innerHTML = $('#lines').innerHTML = ''; const add = (g: Group, slot: number, left: boolean) => { const el = document.createElement('button'); el.className = `call${left ? '' : ' r'}`; el.dataset.a = 'mus'; el.dataset.v = g; el.innerHTML = `<b class="n"></b><span class="m">${muscle(g)}</span>`; $('#calls').append(el); const line = document.createElementNS('http://www.w3.org/2000/svg', 'g'); line.innerHTML = '<path/><circle r="4.5"/>'; $('#lines').append(line); this.calls.set(g + slot, { el, line, g, slot, left, y: 0 }); };
      if (m) { const L = only(isBack ? BACK : FRONT); L.forEach((g, i) => add(g, 0, i % 2 === 0)); } else { only(isBack ? BACK : FRONT).forEach(g => add(g, 0, true)); only(isBack ? FRONT : BACK).forEach(g => add(g, 1, false)); } this.callText(counts(this.S, 0, this.week), this.levelsAt());
    }
    const st = $('#stage').getBoundingClientRect(), pad = m ? 12 : Math.max(24, (st.width - 1060) / 2), gap = m ? 56 : Math.min(62, (st.height - 24) / 8.2);
    for (const left of [true, false]) {
      const K = [...this.calls.values()].filter(k => k.left === left).map(k => { const a = v.project(k.slot, k.g, 1)!, b = v.project(k.slot, k.g, -1)!, o = a.f > b.f + 0.25 ? a : b.f > a.f + 0.25 ? b : (left ? (a.x < b.x ? a : b) : (a.x > b.x ? a : b)); return { k, o, y: o.y }; }).sort((a, b) => a.y - b.y);
      // spread the labels without crossing: push down, then back up
      const lo = st.top + 28, hi = st.bottom - 34; let y = lo; for (const c of K) { c.y = Math.max(c.y, y); y = c.y + gap; } y = hi; for (let i = K.length - 1; i >= 0; i--) { K[i].y = Math.min(K[i].y, y); y = K[i].y - gap; }
      for (const { k, o, y } of K) { const w = k.el.offsetWidth, x = left ? st.left + pad : st.right - pad - w, vis = o.f > -0.7 ? 1 : 0.25; k.el.style.transform = `translate(${x}px,${y - 22}px)`; k.el.style.opacity = String(vis === 1 ? 1 : 0.6); const e = left ? x + w + 8 : x - 8, bend = left ? Math.min(o.x, e + 28) : Math.max(o.x, e - 28); k.line.style.opacity = String(vis); k.line.querySelector('path')!.setAttribute('d', `M${e} ${y}H${bend}L${o.x} ${o.y}`); const ci = k.line.querySelector('circle')!; ci.setAttribute('cx', String(o.x)); ci.setAttribute('cy', String(o.y)); }
    }
  }
  caps() { document.querySelectorAll('.cap').forEach(e => e.remove()); const s = $('#stage').getBoundingClientRect(); if (this.route === 'next') { const e = document.createElement('div'); e.className = 'cap'; e.innerHTML = `<span class="note">${t(this.ses && this.picks?.length ? 'w4s' : 'w4')}</span>`; e.style.cssText = `left:${s.left}px;width:${s.width}px;top:${s.top + 8}px`; $('#ui').append(e); return; } if (this.route !== 'compare') return; document.querySelectorAll('.mon').forEach(e => e.remove()); if (this.grid) { $('#ui').insertAdjacentHTML('beforeend', monthTags(this)); return; } const c = this.cmp(), P = this.pair ? this.sel.map(i => this.mon[i]) : null; ([[c.a, 0], [c.b, 1]] as const).forEach(([p, i]) => { const e = document.createElement('div'); e.className = 'cap'; e.innerHTML = P ? `<b class="num">${monthName(P[i])}</b><span class="note">${nSets(P[i].sets)}, ${nSes(P[i].sessions)}</span>` : `<b class="num">${t(i ? 'now' : 'before')}</b><span class="note">${day(p.from, true)} – ${day(p.to - 2, true)}</span>`; e.style.cssText = `left:${s.left + i * s.width / 2}px;width:${s.width / 2}px;top:${s.top + 8}px`; $('#ui').append(e); }); }

  /* ---------- statue ---------- */
  unmount() { const v = this.v; if (v?.extra) { v.scene.remove(v.extra); (v.extra as THREE_Mesh).geometry.dispose(); v.extra = null; v.studio.floor.visible = true; v.touch(); } }
  async cast() {
    const s = this.st, v = this.v; if (s.busy || this.reading || !this.hOk()) return; const { head, sex } = this.p; if (this.near) { this.near = false; this.scene(); } s.busy = true; s.f = 0; s.err = false; s.solid = null; this.unmount(); this.render(); const S = await import('./statue');
    try { const label = [s.name.trim(), s.year.trim()].filter(Boolean).join(' ').toUpperCase(); const made = await S.cast({ sex, head, values: this.levelsAt(this.n - 1), height: s.h, label, small: this.mobile }, f => { s.f = f; const e = $('[data-cast]'); if (e) e.style.width = `${f * 100}%`; }); if (head === this.p.head && sex === this.p.sex) s.solid = made; /* the head was changed meanwhile: cast again */ if (v && s.solid && this.route === 'statue') { this.unmount(); v.extra = S.mesh(s.solid, s.h, S.finish(s.fin)); v.scene.add(v.extra); v.move({ yaw: 0.45, pitch: 0.08 }, 700); v.touch(); } }
    catch (e) { console.error(e); s.err = true; } s.busy = false; if (this.route === 'statue') this.render();
  }
  /** picture of the statue to post: shown first, shared only on a second press */
  async shareStatue(b: HTMLButtonElement) {
    const v = this.v, s = this.st; if (!v?.extra || b.disabled) return; b.disabled = true; await new Promise(r => setTimeout(r, 30));
    try { const im = v.portrait(1080, 1440, { yaw: 0.45, pitch: 0.06, x: 0, y: 1.03, vis: 2.12 }), { statueCard } = await import('./card'); if (!im || !s.solid) return; const f = new File([await statueCard({ sets: totalSets(this.S), title: this.periodName(), demo: this.ds.demo, statue: im })], 'fonte-statue.png', { type: 'image/png' }); if (this.route === 'statue') this.shot(true, f); } catch (e) { console.error(e); this.toast(t('stShErr')); } finally { b.disabled = false; }
  }
  shot(on: boolean, f?: File) {
    const was = $('#shot'), ui = $('#ui'); if (was) { URL.revokeObjectURL(was.querySelector('img')!.src); was.remove(); ui.inert = false; $<HTMLElement>('[data-a=stshare]')?.focus({ preventScroll: true }); } if (!on || !f) return;
    const can = this.mobile && !!navigator.canShare?.({ files: [f] }), e = document.createElement('div'); e.id = 'shot'; e.onkeydown = k => { if (k.key === 'Escape') this.shot(false); }; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', t('stShare')); e.innerHTML = `<i data-a="shotx"></i><div><img alt="${t('stShAlt')}" src="${URL.createObjectURL(f)}"><p class="note">${t(this.p.head.face ? 'stShFace' : 'stShNote')}</p><div class="go"><button class="btn pri w">${t(can ? 'stShGo' : 'stShSave')}</button><button class="btn w" data-a="shotx">${t('close')}</button></div></div>`;
    e.querySelector<HTMLButtonElement>('.pri')!.onclick = async () => { if (can) navigator.share({ files: [f] }).catch(() => {}); else (await import('./statue')).download(f, f.name); }; document.body.append(e); ui.inert = true; e.querySelector<HTMLElement>('.pri')!.focus({ preventScroll: true });
  }
  invalidate() { if (this.st.solid) { this.st.solid = null; this.unmount(); this.render(); this.scene(); } }

  /* ---------- events ---------- */
  open(o: boolean) { document.body.classList.toggle('open', o); $('#grip')?.setAttribute('aria-expanded', String(o)); if (!o && $('#panel')) $('#panel').scrollTop = 0; }
  async click(e: MouseEvent) {
    const b = (e.target as Element).closest<HTMLElement>('[data-a]'); if (!b) return; const a = b.dataset.a!, x = b.dataset.v ?? '', p = this.p, s = this.st;
    if (this.story?.click(a, b)) return;
    if (a === 'mus') location.hash = '#/body/' + x;
    else if (a === 'open') this.open(!document.body.classList.contains('open'));
    else if (a === 'lang') { p.lang = x as Lang; setLang(p.lang); this.save(); if (this.ds.demo) { const w = this.week, k = this.period; this.setData(demo(p.lang)); this.setPeriod(k); this.week = w; } else this.picks = null; this.callSet = ''; this.render(); this.scene(0); }
    else if (a === 'play') { if (this.playing) { this.stop(); this.tick(); } else { this.sculpt = true; this.v?.bodies[0].mesh && this.v.bodies[0].setSculpt(true); this.press('sculpt', '1'); this.play(); } }
    else if (a === 'sculpt') { this.sculpt = x === '1'; this.v?.bodies[0].mesh && this.v.bodies[0].setSculpt(this.sculpt); this.press(a, x); this.v?.touch(); }
    else if (a === 'ref') { p.ref = x as Prefs['ref']; this.save(); this.render(); this.scene(); }
    else if (a === 'goal' || a === 'greset') {
      const g = b.dataset.g as Group; p.goals = a === 'goal' ? { ...p.goals, [g]: Math.min(MAX_GOAL, Math.max(0, p.goals[g] + Number(x))) } : { ...GOALS }; this.save(); this.remake(); this.render(); this.scene();
      const f = a === 'greset' ? $<HTMLButtonElement>('[data-a=greset]') : $<HTMLButtonElement>(`[data-a=goal][data-g=${g}][data-v="${x}"]:not(:disabled)`) ?? $<HTMLButtonElement>(`[data-a=goal][data-g=${g}]:not(:disabled)`); f?.focus({ preventScroll: true });
    }
    else if (a === 'time') { this.ownTime = x === 'x'; if (this.ownTime) this.timeTxt = String(p.mins); else { p.mins = Number(x); this.save(); } this.remake(); this.render(); this.scene(); if (this.ownTime) { const n = $<HTMLInputElement>('[data-a=timex]'); n.focus({ preventScroll: true }); n.select(); } else $<HTMLElement>(`[data-a=time][data-v="${x}"]`)?.focus({ preventScroll: true }); }
    else if (a === 'look') { p.look = x as Prefs['look']; this.save(); this.press(a, x); this.scene(); }
    else if (a === 'sex' || a === 'who') { await this.setSex(x as Sex); $<HTMLElement>(a === 'sex' ? `[data-a=sex][data-v=${x}]` : '[data-a=whoask]')?.focus({ preventScroll: true }); }
    else if (a === 'connect') { if (!e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); this.ask(); } } else if (a === 'askx') this.ask(false);
    else if (a === 'whoask') this.who(true);
    else if (a === 'hair' || a === 'tone' || a === 'specs' || a === 'beard') { this.press(a, x); if (a === 'hair') p.cut = true; await this.setHead(a === 'hair' ? { hair: x as Hair } : a === 'tone' ? { tone: x as Tone } : a === 'specs' ? { glasses: x as Glasses } : { beard: x === '1' }); if (a === 'specs' && this.route === 'head') { this.render(); $<HTMLElement>(`[data-a=specs][data-v=${x}]`)?.focus({ preventScroll: true }); } }
    else if (a === 'faceoff') { this.faceMsg = null; await this.setHead({ face: null, skin: null, side: null }); this.render(); } else if (a === 'film' || a === 'filmside') void this.film(a === 'film' ? 'front' : 'side'); else if (a === 'stshare') void this.shareStatue(b as HTMLButtonElement); else if (a === 'shotx') this.shot(false); else if (a === 'near') { this.turned = false; this.near = x === '1'; this.press(a, x); this.scene(); }
    else if (a === 'span') { this.span = x as Span; this.sel = []; this.render(); this.scene(); $<HTMLElement>(`[data-a=span][data-v=${x}]`)?.focus({ preventScroll: true }); }
    else if (a === 'mon') this.pickMonth(Number(x)); else if (a === 'mall') this.pickMonth(-1); else if (a === 'wk') { clearTimeout(this.wkT); this.weekTo(x === '1'); }
    else if (a === 'install') { const i = this.inst; this.inst = null; b.remove(); await i?.prompt(); }
    else if (a === 'logout') { await disconnect(); try { Object.keys(localStorage).filter(k => k.startsWith('fonte.')).forEach(k => localStorage.removeItem(k)); } catch { /* ignore */ } s.name = ''; this.p = this.prefs({ lang: p.lang }); this.period = '12m'; this.vacant = false; this.seen = 0; this.setData(demo(p.lang)); location.hash = '#/'; this.who(); this.toast(t('erased')); }
    else if (a === 'sth') { if (s.busy) return; s.custom = x === 'x'; if (s.custom) s.hx = String(s.h); else s.h = Number(x); if (s.solid) this.invalidate(); else this.render(); (s.custom ? $<HTMLInputElement>('[data-a=sthx]') : $<HTMLElement>(`[data-a=sth][data-v="${x}"]`))?.focus({ preventScroll: true }); if (s.custom) $<HTMLInputElement>('[data-a=sthx]')?.select(); }
    else if (a === 'ses') { this.ses = x === '1'; this.press(a, x); this.caps(); this.nextLive(); } else if (a === 'stfin') { s.fin = x as 'stone' | 'bronze'; this.press(a, x); if (this.v?.extra) { const { finish } = await import('./statue'); (this.v.extra as THREE_Mesh).material = finish(s.fin); this.v.touch(); } else this.scene(); }
    else if (a === 'cast') void this.cast(); else if (a === 'stdl') { const { file, download } = await import('./statue'); download(file(s.solid!), `fonte-${s.h}mm.zip`); }
    else if (a === 'rm') { this.picks!.splice(Number(x), 1); this.render(); } else if (a === 'nreset') { this.remake(); this.render(); }
    else if (a === 'copy') { const l = this.ds.unit === 'lbs', txt = this.picks!.map(k => `${k.name}: ${k.sets} × ${k.reps}${k.kg ? `, ${l ? Math.round(k.kg * 2.20462) + ' lb' : nf(k.kg) + ' kg'}` : ''}`).join('\n'); try { await navigator.clipboard.writeText(txt); this.toast(t('copied')); } catch { this.toast(t('copyNo')); if (!$('#txt')) b.insertAdjacentHTML('afterend', `<textarea id="txt" class="inp" rows="6" readonly style="margin-top:12px;padding:12px">${esc(txt)}</textarea>`); } }
  }
  press(a: string, x: string) { document.querySelectorAll<HTMLElement>(`[aria-pressed][data-a=${a}]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === x))); }
  input(e: Event) {
    const i = e.target as HTMLInputElement, a = i.dataset.a; if (a === 'week') { this.stop(); this.setWeek(Number(i.value)); }
    else if (a === 'stname' || a === 'styear') { const k = a === 'stname' ? 'name' : 'year'; this.st[k] = i.value; $('#poster').innerHTML = this.posterText(); this.posterFit(); if (this.st.solid) { const at = i.selectionStart; this.invalidate(); const n = $<HTMLInputElement>(`[data-a=${a}]`); n.focus(); n.setSelectionRange(at, at); } }
    else if (a === 'sthx') { const s = this.st; s.hx = i.value.replace(/\D/g, ''); if (s.hx !== i.value) i.value = s.hx; if (this.hOk()) s.h = Number(s.hx); if (s.solid) { const at = i.selectionStart; this.invalidate(); const n = $<HTMLInputElement>('[data-a=sthx]'); n.focus(); n.setSelectionRange(at, at); } $('#hn').textContent = this.hNote(); const b = $<HTMLButtonElement>('[data-a=cast]'); if (b) b.disabled = !this.hOk(); }
    else if (a === 'timex') { this.timeTxt = i.value.replace(/\D/g, ''); if (this.timeOk()) { this.p.mins = Number(this.timeTxt); this.save(); this.remake(); } const at = i.selectionStart; this.render(); this.scene(); const n = $<HTMLInputElement>('[data-a=timex]'); n.focus({ preventScroll: true }); n.setSelectionRange(at, at); }
    else if (a === 'q') { const k = this.picks![Number(i.dataset.v)], n = i.value === '' ? null : Number(i.value); if (i.dataset.k === 'kg') k.kg = n === null || !(n >= 0) ? null : this.ds.unit === 'lbs' ? n / 2.20462 : n; else if (n && n > 0) k[i.dataset.k as 'sets' | 'reps'] = Math.round(n); this.nextLive(); }
  }
  change(e: Event) {
    const i = e.target as HTMLSelectElement, a = i.dataset.a; if (a === 'period') { this.setPeriod(i.value as PeriodKey); this.st.solid = null; this.callSet = ''; this.render(); this.scene(); $<HTMLElement>('#per')?.focus({ preventScroll: true }); }
    else if (a === 'swap') { const n = Number(i.dataset.v), k = this.picks![n], o = k.options.find(z => z.tid === i.value)!; this.picks![n] = plan(this.ds, { g: k.group, avg: k.why.avg, days: k.why.days }, o, k.sets, k.why.target, k.options); this.render(); }
  }
}
type THREE_Mesh = import('three').Mesh;
export async function start() { const a = new App(); if (import.meta.env.DEV) (window as unknown as { app: App }).app = a; await a.boot(); }
