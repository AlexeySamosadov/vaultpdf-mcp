import { readFile, writeFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";

export function parseRanges(spec, n) {
  const out = [];
  for (const part of String(spec).split(",")) {
    const p = part.trim();
    if (!p) continue;
    if (p.includes("-")) {
      const [a, b] = p.split("-").map(s => parseInt(s, 10));
      if (Number.isNaN(a) || Number.isNaN(b)) continue;
      for (let i = a; i <= b; i++) if (i >= 1 && i <= n) out.push(i - 1);
    } else {
      const i = parseInt(p, 10);
      if (i >= 1 && i <= n) out.push(i - 1);
    }
  }
  return [...new Set(out)];
}

export async function pdfInfo(path) {
  const doc = await PDFDocument.load(await readFile(path), { ignoreEncryption: true });
  const sizes = doc.getPages().map((pg, i) => {
    const { width, height } = pg.getSize();
    return `  p${i + 1}: ${Math.round(width)}×${Math.round(height)}`;
  });
  return `${doc.getPageCount()} page(s)\n${sizes.join("\n")}`;
}

export async function pdfMerge(inputs, output) {
  if (!Array.isArray(inputs) || inputs.length < 1) throw new Error("Provide at least one input PDF path");
  const out = await PDFDocument.create();
  for (const f of inputs) {
    const src = await PDFDocument.load(await readFile(f), { ignoreEncryption: true });
    const copied = await out.copyPages(src, src.getPageIndices());
    copied.forEach(p => out.addPage(p));
  }
  await writeFile(output, await out.save());
  return `Merged ${inputs.length} file(s) → ${output} (${out.getPageCount()} pages)`;
}

export async function pdfSplit(input, pages, output) {
  const src = await PDFDocument.load(await readFile(input), { ignoreEncryption: true });
  const idx = parseRanges(pages, src.getPageCount());
  if (!idx.length) throw new Error(`No valid pages in selection "${pages}" (doc has ${src.getPageCount()} pages)`);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, idx);
  copied.forEach(p => out.addPage(p));
  await writeFile(output, await out.save());
  return `Extracted ${idx.length} page(s) [${idx.map(i => i + 1).join(",")}] → ${output}`;
}

export async function imagesToPdf(images, output) {
  if (!Array.isArray(images) || images.length < 1) throw new Error("Provide at least one image path");
  const out = await PDFDocument.create();
  for (const f of images) {
    const bytes = await readFile(f);
    const img = /\.png$/i.test(f) ? await out.embedPng(bytes) : await out.embedJpg(bytes);
    const pg = out.addPage([img.width, img.height]);
    pg.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
  }
  await writeFile(output, await out.save());
  return `Built PDF from ${images.length} image(s) → ${output} (${out.getPageCount()} pages)`;
}
