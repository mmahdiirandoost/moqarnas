/**
 * Optional reference photo of the real room: downscaled in the browser before it is stored,
 * and sampled for wall / floor colours (works without any AI).
 */

const MAX_EDGE = 1024;
export const MAX_PHOTO_CHARS = 350_000;        // the backend rejects bigger photos
export const MAX_FILE_BYTES = 15 * 1024 * 1024;

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error('That file is not an image we can read.'));
  img.src = src;
});

const readAsDataUrl = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(new Error('Could not read the file.'));
  r.readAsDataURL(file);
});

/** File -> JPEG data URL no larger than MAX_EDGE px and MAX_PHOTO_CHARS characters */
export async function compressPhoto(file) {
  if (!file || !/^image\//.test(file.type || '')) throw new Error('Please choose a JPG, PNG or WebP image.');
  if (file.size > MAX_FILE_BYTES) throw new Error('That image is too large (max 15 MB).');
  const img = await loadImage(await readAsDataUrl(file));
  for (const [edge, q] of [[MAX_EDGE, 0.8], [900, 0.72], [720, 0.66], [560, 0.6]]) {
    const s = Math.min(1, edge / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((img.naturalWidth || img.width) * s));
    c.height = Math.max(1, Math.round((img.naturalHeight || img.height) * s));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', q);
    if (url.length <= MAX_PHOTO_CHARS) return url;
  }
  throw new Error('That image is too detailed to keep. Try a smaller photo.');
}

const toHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/** median colour of a list of [r,g,b] (robust against furniture in front of the wall) */
export function medianColour(pixels) {
  if (!pixels.length) return null;
  const med = (i) => { const v = pixels.map((p) => p[i]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
  return toHex(med(0), med(1), med(2));
}

/** {wall, floor} colours sampled from the upper and lower bands of the photo; null where there is no canvas */
export async function samplePhotoColours(dataUrl) {
  const img = await loadImage(dataUrl);
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext && c.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, 64, 64);
  const { data } = ctx.getImageData(0, 0, 64, 64);
  const band = (y0, y1) => {
    const out = [];
    for (let y = y0; y < y1; y++) for (let x = 8; x < 56; x++) { const i = (y * 64 + x) * 4; out.push([data[i], data[i + 1], data[i + 2]]); }
    return out;
  };
  return { wall: medianColour(band(10, 26)), floor: medianColour(band(52, 62)) };
}
