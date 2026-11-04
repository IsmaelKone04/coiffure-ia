/** Export d'images à partager : résultat seul ou collage Avant / Après, avec filigrane optionnel. */

export const WATERMARK_TEXT = "CoiffureIA";

/** Rectangle source qui remplit (cover) une cellule de dimensions données, centré. Pur, donc testable. */
export function coverRect(srcW: number, srcH: number, dstW: number, dstH: number) {
  const scale = Math.max(dstW / srcW, dstH / srcH);
  const w = dstW / scale;
  const h = dstH / scale;
  return { sx: (srcW - w) / 2, sy: (srcH - h) / 2, sw: w, sh: h };
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image illisible."));
    img.src = url;
  });
}

function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export impossible."))), "image/jpeg", 0.92),
  );
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const { sx, sy, sw, sh } = coverRect(img.naturalWidth, img.naturalHeight, w, h);
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, align: CanvasTextAlign) {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  const w = ctx.measureText(text).width;
  const padX = size * 0.7;
  const h = size * 1.9;
  const left = align === "left" ? x : align === "right" ? x - w - padX * 2 : x - w / 2 - padX;
  ctx.fillStyle = "rgba(10,10,14,0.65)";
  ctx.beginPath();
  ctx.roundRect(left, y, w + padX * 2, h, h / 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.fillText(text, left + padX, y + h / 2);
}

function drawWatermark(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const size = Math.max(14, Math.round(width * 0.035));
  const margin = size;
  drawLabel(ctx, WATERMARK_TEXT, width - margin, height - margin - size * 1.9, size, "right");
}

/** Résultat seul, au format d'origine ; sans filigrane on renvoie le blob tel quel. */
export async function watermarkedImage(url: string, blob: Blob, watermark: boolean): Promise<Blob> {
  if (!watermark) return blob;
  const img = await loadImage(url);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Export impossible.");
  ctx.drawImage(img, 0, 0);
  drawWatermark(ctx, canvas.width, canvas.height);
  return toJpeg(canvas);
}

const CELL_W = 720;
const CELL_H = 960;
const GAP = 8;

/** Une seule image : avant à gauche, après à droite. */
export async function beforeAfterCollage(beforeUrl: string, afterUrl: string, watermark: boolean): Promise<Blob> {
  const [before, after] = await Promise.all([loadImage(beforeUrl), loadImage(afterUrl)]);
  const canvas = document.createElement("canvas");
  canvas.width = CELL_W * 2 + GAP;
  canvas.height = CELL_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Export impossible.");
  ctx.fillStyle = "#0a0a0e";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawCover(ctx, before, 0, 0, CELL_W, CELL_H);
  drawCover(ctx, after, CELL_W + GAP, 0, CELL_W, CELL_H);
  const size = 30;
  drawLabel(ctx, "Avant", 24, 24, size, "left");
  drawLabel(ctx, "Après", CELL_W + GAP + 24, 24, size, "left");
  if (watermark) drawWatermark(ctx, canvas.width, canvas.height);
  return toJpeg(canvas);
}

/** Colonnes et lignes d'une planche de `count` vignettes (au plus 3 colonnes, pour rester lisible). */
export function gridLayout(count: number) {
  const cols = count <= 1 ? 1 : count <= 4 ? 2 : 3;
  return { cols, rows: Math.max(1, Math.ceil(count / cols)) };
}

export interface SheetItem {
  url: string;
  label: string;
}

const SHEET_CELL_W = 600;
const SHEET_CELL_H = 800;
const SHEET_GAP = 10;

/** Planche comparative : la photo d'origine puis chaque essai, chacun avec son étiquette. */
export async function comparisonSheet(beforeUrl: string, items: SheetItem[], watermark: boolean): Promise<Blob> {
  const cells: SheetItem[] = [{ url: beforeUrl, label: "Avant" }, ...items];
  const images = await Promise.all(cells.map((c) => loadImage(c.url)));
  const { cols, rows } = gridLayout(cells.length);
  const canvas = document.createElement("canvas");
  canvas.width = cols * SHEET_CELL_W + (cols - 1) * SHEET_GAP;
  canvas.height = rows * SHEET_CELL_H + (rows - 1) * SHEET_GAP;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Export impossible.");
  ctx.fillStyle = "#0a0a0e";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  cells.forEach((cell, i) => {
    const x = (i % cols) * (SHEET_CELL_W + SHEET_GAP);
    const y = Math.floor(i / cols) * (SHEET_CELL_H + SHEET_GAP);
    drawCover(ctx, images[i], x, y, SHEET_CELL_W, SHEET_CELL_H);
    drawLabel(ctx, cell.label, x + 16, y + 16, 26, "left");
  });
  if (watermark) drawWatermark(ctx, canvas.width, canvas.height);
  return toJpeg(canvas);
}

/** PDF d'une page contenant un seul JPEG, mis à l'échelle pour tenir dans la page A4 avec une marge. Sans dépendance. */
export function jpegToPdf(jpeg: Uint8Array, imgW: number, imgH: number): Uint8Array {
  const PAGE_W = 595; // A4 en points
  const PAGE_H = 842;
  const MARGIN = 28;
  const scale = Math.min((PAGE_W - 2 * MARGIN) / imgW, (PAGE_H - 2 * MARGIN) / imgH);
  const w = +(imgW * scale).toFixed(2);
  const h = +(imgH * scale).toFixed(2);
  const x = +((PAGE_W - w) / 2).toFixed(2);
  const y = +((PAGE_H - h) / 2).toFixed(2);
  const content = `q ${w} 0 0 ${h} ${x} ${y} cm /Im0 Do Q`;

  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (data: Uint8Array | string) => {
    const bytes = typeof data === "string" ? enc.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  const object = (n: number, body: string) => {
    offsets[n] = length;
    push(`${n} 0 obj\n${body}\nendobj\n`);
  };

  push("%PDF-1.4\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`,
  );
  object(4, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  offsets[5] = length;
  push(
    `5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
  );
  push(jpeg);
  push("\nendstream\nendobj\n");

  const xref = length;
  let table = `xref\n0 6\n0000000000 65535 f \n`;
  for (let n = 1; n <= 5; n++) table += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  push(`${table}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}
