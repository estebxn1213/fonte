import { build, type Job } from './sdf';
self.onmessage = (e: MessageEvent<Job & { id: number }>) => { try { const r = build(e.data, f => self.postMessage({ id: e.data.id, f })); (self as unknown as Worker).postMessage({ id: e.data.id, r }, [r.positions.buffer, r.index.buffer]); } catch (x) { self.postMessage({ id: e.data.id, error: String(x) }); } };
