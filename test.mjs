/* Functional test of the PDF lib (no MCP transport needed). */
import { writeFile, readFile, rm } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { pdfInfo, pdfMerge, pdfSplit, imagesToPdf, parseRanges } from "./lib.mjs";

const T = "/tmp/vpmcp";
await rm(T, { recursive: true, force: true });
await (await import("node:fs/promises")).mkdir(T, { recursive: true });

async function makePdf(path, n) {
  const d = await PDFDocument.create();
  for (let i = 0; i < n; i++) d.addPage([200, 300]);
  await writeFile(path, await d.save());
}

let pass = 0, fail = 0;
const ok = (c, m) => { c ? (pass++, console.log("✓ " + m)) : (fail++, console.log("✗ " + m)); };

// parseRanges
ok(JSON.stringify(parseRanges("1-3,5", 10)) === JSON.stringify([0,1,2,4]), "parseRanges 1-3,5");
ok(JSON.stringify(parseRanges("9-99", 5)) === JSON.stringify([]), "parseRanges clamps out-of-range");

// fixtures
await makePdf(`${T}/a.pdf`, 3);
await makePdf(`${T}/b.pdf`, 2);

ok((await pdfInfo(`${T}/a.pdf`)).startsWith("3 page"), "pdf_info reports 3 pages");

await pdfMerge([`${T}/a.pdf`, `${T}/b.pdf`], `${T}/m.pdf`);
const merged = await PDFDocument.load(await readFile(`${T}/m.pdf`));
ok(merged.getPageCount() === 5, "pdf_merge -> 5 pages");

await pdfSplit(`${T}/a.pdf`, "1,3", `${T}/s.pdf`);
const split = await PDFDocument.load(await readFile(`${T}/s.pdf`));
ok(split.getPageCount() === 2, "pdf_split '1,3' -> 2 pages");

// images_to_pdf using an existing PNG
await imagesToPdf(["/Users/alexey/clipvault/icons/128.png"], `${T}/img.pdf`);
const ip = await PDFDocument.load(await readFile(`${T}/img.pdf`));
ok(ip.getPageCount() === 1, "images_to_pdf -> 1 page");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
