/* Functional test of the PDF lib (no MCP transport needed). */
import { writeFile, readFile, rm, access } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { pdfInfo, pdfMerge, pdfSplit, imagesToPdf, parseRanges, pdfWatermark, pdfRotate, pdfDeletePages } from "./lib.mjs";
import { licenseStatus } from "./license.mjs";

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

// images_to_pdf using an existing PNG (skip gracefully if fixture missing)
const PNG = "/Users/alexey/clipvault/icons/128.png";
let havePng = true; try { await access(PNG); } catch { havePng = false; }
if (havePng) {
  await imagesToPdf([PNG], `${T}/img.pdf`);
  const ip = await PDFDocument.load(await readFile(`${T}/img.pdf`));
  ok(ip.getPageCount() === 1, "images_to_pdf -> 1 page");
} else {
  console.log("· images_to_pdf skipped (no fixture PNG)");
}

// --- Pro tools ---
await pdfWatermark(`${T}/a.pdf`, "CONFIDENTIAL", `${T}/wm.pdf`);
ok((await PDFDocument.load(await readFile(`${T}/wm.pdf`))).getPageCount() === 3, "pdf_watermark keeps 3 pages");

await pdfRotate(`${T}/a.pdf`, 90, "1", `${T}/rot.pdf`);
ok((await PDFDocument.load(await readFile(`${T}/rot.pdf`))).getPage(0).getRotation().angle === 90, "pdf_rotate page1 -> 90deg");

await pdfDeletePages(`${T}/a.pdf`, "2", `${T}/del.pdf`);
ok((await PDFDocument.load(await readFile(`${T}/del.pdf`))).getPageCount() === 2, "pdf_delete_pages '2' -> 2 pages");

// --- License rail round-trip (proves crypto-Pro actually works) ---
const b64url = b => Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function sign(payload) {
  const priv = JSON.parse(await readFile("./license_private_key.json", "utf8"));
  const key = await crypto.subtle.importKey("jwk", priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const data = new TextEncoder().encode(JSON.stringify(payload));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, data);
  return b64url(data) + "." + b64url(new Uint8Array(sig));
}
delete process.env.VAULTPDF_LICENSE;
ok((await licenseStatus()).pro === false, "license: pro=false without env");
process.env.VAULTPDF_LICENSE = await sign({ email: "t@t.io", plan: "pro", iat: Math.floor(Date.now() / 1000) });
ok((await licenseStatus()).pro === true, "license: pro=true with valid signed Pro key");
process.env.VAULTPDF_LICENSE = await sign({ email: "t@t.io", plan: "free", iat: 0 });
ok((await licenseStatus()).pro === false, "license: pro=false for non-pro plan");
process.env.VAULTPDF_LICENSE = "tampered.signature";
ok((await licenseStatus()).pro === false, "license: pro=false for tampered key");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
