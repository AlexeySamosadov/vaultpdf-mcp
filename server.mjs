#!/usr/bin/env node
/**
 * VaultPDF MCP — local PDF tools for AI agents (Claude, ChatGPT Apps, any MCP host).
 * Files are read and written on the local machine; nothing is uploaded.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { pdfInfo, pdfMerge, pdfSplit, imagesToPdf, pdfWatermark, pdfRotate, pdfDeletePages } from "./lib.mjs";
import { licenseStatus, upgradeMessage } from "./license.mjs";

const server = new McpServer({ name: "vaultpdf-mcp", version: "0.2.0" });
const text = t => ({ content: [{ type: "text", text: t }] });
const wrap = fn => async (args) => {
  try { return text(await fn(args)); }
  catch (e) { return { isError: true, content: [{ type: "text", text: "Error: " + e.message }] }; }
};
// Pro tools: run only with a valid VAULTPDF_LICENSE, else return upgrade instructions.
const pro = fn => async (args) => {
  const st = await licenseStatus();
  if (!st.pro) return text(upgradeMessage(st.reason));
  try { return text(await fn(args)); }
  catch (e) { return { isError: true, content: [{ type: "text", text: "Error: " + e.message }] }; }
};

server.registerTool("pdf_info", {
  title: "PDF info",
  description: "Return the page count and per-page dimensions of a local PDF.",
  inputSchema: { path: z.string().describe("Absolute path to the PDF") }
}, wrap(({ path }) => pdfInfo(path)));

server.registerTool("pdf_merge", {
  title: "Merge PDFs",
  description: "Merge several local PDFs into one, in the given order.",
  inputSchema: {
    inputs: z.array(z.string()).describe("Absolute paths of PDFs to merge, in order"),
    output: z.string().describe("Absolute path to write the merged PDF")
  }
}, wrap(({ inputs, output }) => pdfMerge(inputs, output)));

server.registerTool("pdf_split", {
  title: "Split / extract PDF pages",
  description: "Extract selected pages (1-based, e.g. '1-3,5,8') from a local PDF into a new PDF.",
  inputSchema: {
    input: z.string().describe("Absolute path to the source PDF"),
    pages: z.string().describe("Page selection, 1-based, e.g. '1-3,5,8-9'"),
    output: z.string().describe("Absolute path to write the extracted PDF")
  }
}, wrap(({ input, pages, output }) => pdfSplit(input, pages, output)));

server.registerTool("images_to_pdf", {
  title: "Images to PDF",
  description: "Combine local JPG/PNG images into one PDF, one image per page, in order.",
  inputSchema: {
    images: z.array(z.string()).describe("Absolute paths of .jpg/.png images, in order"),
    output: z.string().describe("Absolute path to write the PDF")
  }
}, wrap(({ images, output }) => imagesToPdf(images, output)));

/* ---- Pro tools (one-time 9 USDC license; see README) ---- */

server.registerTool("pdf_watermark", {
  title: "Watermark PDF (Pro)",
  description: "Pro: stamp a diagonal text watermark on every page of a local PDF.",
  inputSchema: {
    input: z.string().describe("Absolute path to the source PDF"),
    text: z.string().describe("Watermark text, e.g. 'CONFIDENTIAL'"),
    output: z.string().describe("Absolute path to write the watermarked PDF")
  }
}, pro(({ input, text, output }) => pdfWatermark(input, text, output)));

server.registerTool("pdf_rotate", {
  title: "Rotate PDF pages (Pro)",
  description: "Pro: rotate pages of a local PDF by 90/180/270 degrees (all pages, or a selection like '1-3,5').",
  inputSchema: {
    input: z.string().describe("Absolute path to the source PDF"),
    degrees: z.number().describe("Rotation in degrees (90, 180, or 270)"),
    pages: z.string().optional().describe("Optional page selection, 1-based, e.g. '1-3,5'. Omit for all pages."),
    output: z.string().describe("Absolute path to write the rotated PDF")
  }
}, pro(({ input, degrees, pages, output }) => pdfRotate(input, degrees, pages, output)));

server.registerTool("pdf_delete_pages", {
  title: "Delete PDF pages (Pro)",
  description: "Pro: remove selected pages (1-based, e.g. '2,5-7') from a local PDF.",
  inputSchema: {
    input: z.string().describe("Absolute path to the source PDF"),
    pages: z.string().describe("Pages to delete, 1-based, e.g. '2,5-7'"),
    output: z.string().describe("Absolute path to write the result")
  }
}, pro(({ input, pages, output }) => pdfDeletePages(input, pages, output)));

await server.connect(new StdioServerTransport());
