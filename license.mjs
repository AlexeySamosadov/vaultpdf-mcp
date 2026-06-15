// Offline license verification for VaultPDF MCP Pro.
// Public key only — licenses are signed by the holder of the matching private key
// (kept off this repo, used by the fulfillment GitHub Action after on-chain payment).
const PUBLIC_JWK = {"kty":"EC","x":"MiBMC3Yw5oU9XSbS-kzcwu6_wCuk2kc89-A_d9M2mqc","y":"O9icVCdliOa2nldbTRC5tuhtjk3iOkdD04PpeCF_2V0","crv":"P-256"};

export const PAY = {
  wallet: "0xe339997037C7e1C81829fA3e110d3e82B4bDd48E",
  chain: "Base",
  token: "USDC",
  price: "9",
  contact: "https://github.com/AlexeySamosadov/vaultpdf-mcp/issues/new"
};

function fromB(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const b = Buffer.from(s, "base64");
  return new Uint8Array(b);
}

export async function verifyLicense(str) {
  try {
    const [p, sg] = String(str).trim().split(".");
    if (!p || !sg) return null;
    const key = await crypto.subtle.importKey(
      "jwk", PUBLIC_JWK, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]
    );
    const ok = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" }, key, fromB(sg), fromB(p)
    );
    if (!ok) return null;
    return JSON.parse(new TextDecoder().decode(fromB(p)));
  } catch { return null; }
}

// Reads VAULTPDF_LICENSE from the environment. Returns { pro, reason?, email? }.
export async function licenseStatus() {
  const str = process.env.VAULTPDF_LICENSE;
  if (!str) return { pro: false, reason: "no license set (env VAULTPDF_LICENSE)" };
  const pl = await verifyLicense(str);
  if (!pl) return { pro: false, reason: "invalid license" };
  if (pl.exp && Math.floor(Date.now() / 1000) > pl.exp) return { pro: false, reason: "license expired" };
  if (pl.plan !== "pro") return { pro: false, reason: "license is not a Pro plan" };
  return { pro: true, email: pl.email };
}

export function upgradeMessage(reason) {
  return [
    "🔒 This is a VaultPDF MCP Pro tool.",
    reason ? `(${reason})` : "",
    "",
    `Unlock all Pro tools — one-time ${PAY.price} ${PAY.token} on ${PAY.chain}, no subscription:`,
    `  1. Send ${PAY.price} ${PAY.token} (${PAY.chain}) to: ${PAY.wallet}`,
    `  2. Open an issue with your tx hash + email: ${PAY.contact}`,
    "  3. You'll receive a license key; set it as the VAULTPDF_LICENSE env var and restart.",
    "",
    "Free tools (pdf_info, pdf_merge, pdf_split, images_to_pdf) keep working without a license."
  ].filter(Boolean).join("\n");
}
