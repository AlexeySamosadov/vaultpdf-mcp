#!/usr/bin/env node
/**
 * VaultPDF MCP — local PDF tools for AI agents (Claude, ChatGPT Apps, any MCP host).
 * Files are read and written on the local machine; nothing is uploaded.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { pdfInfo, pdfMerge, pdfSplit, imagesToPdf } from "./lib.mjs";

const server = new McpServer({ name: "vaultpdf-mcp", version: "0.1.0" });
const text = t => ({ content: [{ type: "text", text: t }] });
const wrap = fn => async (args) => {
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

await server.connect(new StdioServerTransport());
