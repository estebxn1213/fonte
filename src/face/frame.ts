/** Frame of the grey print, in the units of the face points (tenths of a millimetre, centred): pixels w x h cover ±x, ±y. */
export const PRINT = { w: 512, h: 672, x: 800, y: 1050 };
/** brightness stored as 255: 1 means "same as the skin around" */
export const FULL = 1.5;
/** outline of the face, among its 468 points */
export const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
export const isPrint = (s: unknown): s is string => typeof s === 'string' && s.startsWith('data:image/jpeg;base64,') && s.length < 120000;
