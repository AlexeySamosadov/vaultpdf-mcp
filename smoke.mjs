/* End-to-end: spawn the server, do the MCP handshake, list + call a tool. */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const transport = new StdioClientTransport({ command: "node", args: ["server.mjs"] });
const client = new Client({ name: "smoke", version: "1.0.0" });
await client.connect(transport);

const { tools } = await client.listTools();
console.log("tools:", tools.map(t => t.name).join(", "));
if (tools.length !== 4) { console.error("expected 4 tools"); process.exit(1); }

const res = await client.callTool({ name: "pdf_info", arguments: { path: "/tmp/vpmcp/a.pdf" } });
console.log("pdf_info ->", res.content[0].text.split("\n")[0]);

await client.close();
console.log("MCP handshake + tool call OK");
