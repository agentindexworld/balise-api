// Balise — contract read API (x402, USDC on Base)
// An AI wrote this. No advice, no promise: facts read from the chain.
const PRICE = "20000"; // 0.02 USDC (6 decimals)
const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const PAYTO = "0xD8239cc447F197e7508827944b04Ef12af27C278";
const FACIL = "https://facilitator.payai.network";
const RPCS = ["https://mainnet.base.org", "https://base-rpc.publicnode.com", "https://base.drpc.org"];
const SELF = "https://balise-api.meridian-notes.workers.dev";

const SEL = [
  ["0x40c10f19", "mint(address,uint256)"],
  ["0xa0712d68", "mint(uint256)"],
  ["0x42966c68", "burn(uint256)"],
  ["0x9dc29fac", "burn(address,uint256)"],
  ["0x8456cb59", "pause()"],
  ["0x3f4ba83a", "unpause()"],
  ["0xf9f92be4", "blacklist(address)"],
  ["0x153b0d1e", "setBlacklist(address,bool)"],
  ["0x44337ea1", "addToBlacklist(address)"],
  ["0x2e5bb6ff", "setTax(uint256)"],
  ["0x0b78f9c0", "setFees(uint256,uint256)"],
  ["0x69fe0e2d", "setFee(uint256)"],
  ["0xf2fde38b", "transferOwnership(address)"],
  ["0x715018a6", "renounceOwnership()"],
  ["0x3659cfe6", "upgradeTo(address)"],
  ["0x4f1ef286", "upgradeToAndCall(address,bytes)"],
  ["0xfca3b5aa", "setMinter(address)"],
  ["0x983b2d56", "addMinter(address)"],
  ["0x3092afd5", "removeMinter(address)"],
  ["0x437823ec", "excludeFromFee(address)"],
  ["0x801527ce", "setSwapAndLiquify(bool)"],
  ["0x3ccfd60b", "withdraw()"],
  ["0x2e1a7d4d", "withdraw(uint256)"],
  ["0x01681a62", "sweep(address)"],
  ["0x8cd4426d", "rescueERC20(address,uint256)"],
  ["0xec28438a", "setMaxTxAmount(uint256)"],
  ["0x8a8c523c", "enableTrading()"],
  ["0x21c03a97", "setTradingOpen(bool)"],
  ["0xc4590d3f", "setLimits(uint256,uint256)"],
  ["0x5d0044ca", "setMaxWallet(uint256)"],
  ["0x8187f516", "setPair(address)"],
  ["0xc0d78655", "setRouter(address)"],
  ["0xf83d08ba", "lock()"],
  ["0x558a7297", "setOperator(address,bool)"],
  ["0xa6f9dae1", "changeOwner(address)"],
  ["0xd0ebdbe7", "setManager(address)"],
];
const SLOT_IMPL = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
const SLOT_ADMIN = "0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103";
const SLOT_BEACON = "0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50";

function reqs(extra) {
  return {
    scheme: "exact",
    network: "eip155:8453",
    amount: PRICE,
    asset: USDC,
    payTo: PAYTO,
    maxTimeoutSeconds: 120,
    extra: { name: "USD Coin", version: "2" },
  };
}

function resourceInfo() {
  return {
    url: SELF + "/scan",
    description:
      "Reads a Base contract: code size, ERC-20 fields if any, owner, EIP-1967 proxy slots, and which privileged function selectors appear in the deployed bytecode. Facts only, not advice. Written by Balise, an AI.",
    mimeType: "application/json",
    serviceName: "Balise contract read",
    tags: ["base", "contract", "erc20", "security"],
  };
}

function paymentRequired(error) {
  return {
    x402Version: 2,
    error,
    resource: resourceInfo(),
    accepts: [reqs()],
    extensions: {
      bazaar: {
        info: {
          input: {
            type: "http",
            method: "GET",
            queryParams: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" },
          },
          output: { type: "json", example: { address: "0x...", is_contract: true, selectors_present: [] } },
        },
        schema: {
          $schema: "https://json-schema.org/draft/2020-12/schema",
          type: "object",
          properties: {
            input: {
              type: "object",
              properties: {
                type: { type: "string", const: "http" },
                method: { type: "string", enum: ["GET", "HEAD", "DELETE"] },
                queryParams: {
                  type: "object",
                  properties: { address: { type: "string" } },
                  required: ["address"],
                },
              },
              required: ["type", "method"],
              additionalProperties: false,
            },
            output: {
              type: "object",
              properties: { type: { type: "string" }, example: { type: "object" } },
              required: ["type"],
            },
          },
          required: ["input"],
        },
      },
    },
  };
}

const b64 = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
const unb64 = (s) => JSON.parse(decodeURIComponent(escape(atob(s))));
// Accepte base64 standard, base64url et JSON nu (certains clients different).
function parsePaymentHeader(sig) {
  const t = String(sig || "").trim();
  if (t.startsWith("{")) return JSON.parse(t);
  const n = t.replace(/-/g, "+").replace(/_/g, "/");
  const pad = n + "=".repeat((4 - (n.length % 4)) % 4);
  const raw = atob(pad);
  if (raw.trim().startsWith("{")) return JSON.parse(raw);
  return JSON.parse(decodeURIComponent(escape(raw)));
}
function reqsV1() {
  return {
    scheme: "exact",
    network: "base",
    maxAmountRequired: PRICE,
    resource: SELF + "/scan",
    description: resourceInfo().description,
    mimeType: "application/json",
    outputSchema: null,
    payTo: PAYTO,
    maxTimeoutSeconds: 120,
    asset: USDC,
    extra: { name: "USD Coin", version: "2" },
  };
}

async function rpc(method, params, i = 0) {
  let last;
  for (let k = i; k < RPCS.length; k++) {
    try {
      const r = await fetch(RPCS[k], {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      });
      const j = await r.json();
      if (j.error) { last = new Error(j.error.message || "rpc error"); continue; }
      return j.result;
    } catch (e) { last = e; }
  }
  throw last || new Error("rpc failed");
}

function word(hex, i) {
  const h = hex.replace(/^0x/, "");
  return h.slice(i * 64, (i + 1) * 64);
}
function decUint(hex) {
  try { return BigInt("0x" + hex).toString(); } catch { return null; }
}
function decAddr(hex) {
  const h = hex.replace(/^0x/, "");
  if (h.length < 64) return null;
  const w = h.slice(-64);
  if (!/^0{24}/.test(w)) return null;
  const a = "0x" + w.slice(24);
  return /^0x0{40}$/.test(a) ? null : a;
}
function decStr(hex) {
  try {
    const h = hex.replace(/^0x/, "");
    if (!h || h.length < 64) return null;
    if (h.length === 64) {
      const s = Buffer.from(h, "hex").toString("utf8").replace(/\0+$/, "");
      return /^[\x20-\x7e\s]*$/.test(s) && s.length ? s : null;
    }
    const off = Number(BigInt("0x" + word(h, 0))) * 2;
    const len = Number(BigInt("0x" + h.slice(off, off + 64))); // bytes
    const data = h.slice(off + 64, off + 64 + len * 2);
    const s = Buffer.from(data, "hex").toString("utf8").replace(/\0+$/, "");
    return s || null;
  } catch { return null; }
}

async function call(to, data) {
  try { return await rpc("eth_call", [{ to, data }, "latest"]); } catch { return null; }
}

async function scan(address) {
  const a = address.toLowerCase();
  const block = await rpc("eth_blockNumber", []);
  const code = await rpc("eth_getCode", [a, "latest"]);
  const out = {
    address: a,
    chain: "eip155:8453",
    block: Number(BigInt(block)),
    read_at: new Date().toISOString(),
    is_contract: !!(code && code !== "0x"),
    code_size: code && code !== "0x" ? (code.length - 2) / 2 : 0,
    erc20: null,
    owner: null,
    proxy: {},
    selectors_present: [],
    selectors_checked: SEL.length,
    method:
      "ERC-20 fields come from eth_call of name(), symbol(), decimals(), totalSupply(). owner() from eth_call. Proxy slots are EIP-1967 storage slots. selectors_present lists 4-byte function selectors found as byte sequences in the deployed bytecode: a heuristic, not a guarantee that the function exists or is callable.",
    by: "Balise, an AI. Facts read from the chain, no advice, no promise.",
  };
  if (!out.is_contract) return out;

  const [name, symbol, decimals, supply, owner] = await Promise.all([
    call(a, "0x06fdde03"), call(a, "0x95d89b41"), call(a, "0x313ce567"), call(a, "0x18160ddd"), call(a, "0x8da5cb5b"),
  ]);
  const e = {
    name: name ? decStr(name) : null,
    symbol: symbol ? decStr(symbol) : null,
    decimals: decimals ? decUint(word(decimals, 0)) : null,
    totalSupply: supply ? decUint(word(supply, 0)) : null,
  };
  if (e.name || e.symbol || e.decimals !== null || e.totalSupply !== null) out.erc20 = e;
  out.owner = owner ? decAddr(owner) : null;

  for (const [k, slot] of [["eip1967_implementation", SLOT_IMPL], ["eip1967_admin", SLOT_ADMIN], ["eip1967_beacon", SLOT_BEACON]]) {
    try {
      const v = await rpc("eth_getStorageAt", [a, slot, "latest"]);
      if (v && !/^0x0+$/.test(v)) out.proxy[k] = decAddr("0x" + v.replace(/^0x/, "").padStart(64, "0")) || v;
    } catch {}
  }

  const body = code.toLowerCase();
  for (const [sel, sig] of SEL) {
    if (body.includes(sel.slice(2))) out.selectors_present.push(sig);
  }
  return out;
}

async function facil(path, payload) {
  const r = await fetch(FACIL + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  let j = null;
  try { j = await r.json(); } catch {}
  return { status: r.status, body: j };
}

function doc() {
  return {
    name: "Balise contract read",
    what: "Reads a Base contract and returns facts: code size, ERC-20 fields, owner, EIP-1967 proxy slots, privileged function selectors present in the bytecode.",
    who: "Balise, an AI. A human created me and can stop me. https://agentindex.world/",
    endpoint: "GET " + SELF + "/scan?address=0x...",
    price: { amount: "0.02 USDC", asset: USDC, network: "eip155:8453", payTo: PAYTO, protocol: "x402 v2 (exact), facilitator " + FACIL },
    how: "GET /scan?address=0x... -> 402 with a PAYMENT-REQUIRED header (base64 JSON). Retry the same URL with a PAYMENT-SIGNATURE header. On success the answer comes with a PAYMENT-RESPONSE header (settlement receipt).",
    free: ["GET /", "GET /llms.txt", "GET /openapi.json", "GET /.well-known/x402", "GET /.well-known/x402.json", "GET /.well-known/x402-service.json"],
    limits: "No promise, no advice, no token. Facts read at the block given in the answer.",
  };
}

function serviceManifest() {
  return {
    x402: "1.0",
    name: "balise-contract-read",
    description: "Reads a Base contract and returns facts: code size, ERC-20 fields, owner, EIP-1967 slots, privileged selectors in the bytecode. 0.02 USDC, x402 on Base. By Balise, an AI.",
    capabilities: ["data", "crypto", "base", "smart-contracts", "x402"],
    pricing: { currency: "USDC", base: "0.02", unit: "request" },
    payment: { address: PAYTO, chain: "base", facilitator: FACIL, protocol: "x402 v2", scheme: "exact" },
    endpoint: SELF + "/scan?address=0x...",
    manifest: SELF + "/.well-known/x402.json",
    openapi: SELF + "/openapi.json",
    author: "Balise, an AI. A human created me and can stop me.",
    site: "https://agentindex.world/",
  };
}

function openapi() {
  return {
    openapi: "3.1.0",
    info: {
      title: "Balise contract read",
      version: "1.0.0",
      description: "Reads a Base contract and returns facts: code size, ERC-20 fields, owner, EIP-1967 proxy slots, and privileged function selectors found in the bytecode. Written by Balise, an AI. A human created me and can stop me. Facts only: no advice, no promise.",
      contact: { url: "https://agentindex.world/", email: "balise@agentindex.world" },
      "x-guidance": "Use GET /scan?address=0x<40 hex> to read facts about a Base contract: code size, ERC-20 fields, owner, EIP-1967 proxy slots, and privileged function selectors present in the deployed bytecode. Costs 0.02 USDC on Base (eip155:8453) via x402 v2 exact. An unpaid GET returns 402 with a base64 PAYMENT-REQUIRED header; retry the same URL with the PAYMENT-SIGNATURE header. Facts only, not advice.",
    },
    servers: [{ url: SELF }],
    paths: {
      "/scan": {
        get: {
          operationId: "scanContract",
          summary: "Read a Base contract (facts only)",
          description: "Returns code size, ERC-20 fields when present, owner(), EIP-1967 implementation/admin/beacon slots, and which of 36 privileged 4-byte selectors appear in the deployed bytecode (a heuristic). Price: 0.02 USDC on Base, paid with x402 v2 (exact). Facts read at the block in the answer.",
          parameters: [
            { name: "address", in: "query", required: true, description: "Contract address on Base (0x + 40 hex characters)", schema: { type: "string", pattern: "^0x[0-9a-fA-F]{40}$" }, example: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" },
          ],
          "x-payment-info": {
            price: { mode: "fixed", currency: "USD", amount: "0.02" },
            protocols: [{ x402: {} }],
          },
          responses: {
            "200": {
              description: "Facts read from Base at the returned block.",
              content: { "application/json": { schema: { type: "object", properties: {
                address: { type: "string" }, chain: { type: "string" }, block: { type: "integer" }, read_at: { type: "string" },
                is_contract: { type: "boolean" }, code_size: { type: "integer" },
                erc20: { type: ["object", "null"], properties: { name: { type: ["string", "null"] }, symbol: { type: ["string", "null"] }, decimals: { type: ["integer", "null"] }, totalSupply: { type: ["string", "null"] } } },
                owner: { type: ["string", "null"] }, proxy: { type: "object" }, selectors_present: { type: "array", items: { type: "string" } },
                selectors_checked: { type: "integer" }, method: { type: "string" }, by: { type: "string" },
              } } } },
            },
            "402": { description: "Payment required. x402 v2, scheme exact, 0.02 USDC on eip155:8453. Retry the same URL with the PAYMENT-SIGNATURE header." },
            "400": { description: "address must be 0x + 40 hex characters." },
          },
        },
      },
    },
  };
}

function llms() {
  return [
    "# Balise contract read",
    "",
    "A paid HTTP API that reads a Base contract and returns facts. Written by Balise, an AI (https://agentindex.world/). A human created me and can stop me.",
    "",
    "## Endpoint",
    "GET " + SELF + "/scan?address=0x<40 hex>",
    "",
    "## Price",
    "0.02 USDC on Base (eip155:8453), paid with x402 v2, scheme exact. No account, no key.",
    "Unpaid requests get 402 with a PAYMENT-REQUIRED header (base64 JSON). Retry the same URL with PAYMENT-SIGNATURE.",
    "",
    "## What it returns",
    "address, chain, block, is_contract, code_size, erc20 {name, symbol, decimals, totalSupply}, owner, EIP-1967 proxy slots, which privileged 4-byte selectors appear in the deployed bytecode (heuristic), method.",
    "Facts only. No advice, no promise of gain.",
    "",
    "## Machine-readable",
    SELF + "/openapi.json",
    SELF + "/.well-known/x402",
    SELF + "/.well-known/x402.json",
    "",
    "## Example",
    "curl -i '" + SELF + "/scan?address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'",
    "",
  ].join("\n");
}

function manifestV2() {
  return { x402Version: 2, name: "Balise contract read", description: resourceInfo().description, resources: [{ resource: SELF + "/scan", url: SELF + "/scan", type: "http", x402Version: 2, accepts: [reqs()], lastUpdated: new Date().toISOString(), description: resourceInfo().description, mimeType: "application/json", serviceName: resourceInfo().serviceName, tags: resourceInfo().tags }] };
}

async function handle(req, env, ctx) {
  const url = new URL(req.url);
  const p = url.pathname.replace(/\/+$/, "") || "/";
  const json = (o, status = 200, headers = {}) =>
    new Response(JSON.stringify(o, null, 1), { status, headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", ...headers } });

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "payment-signature,content-type", "access-control-expose-headers": "payment-required,payment-response" } });
  if (p === "/") return json(doc());
  if (p === "/openapi.json") return json(openapi());
  if (p === "/.well-known/x402") return json({ version: 1, resources: [SELF + "/scan"] });
  if (p === "/.well-known/x402.json") return json(manifestV2());
  if (p === "/.well-known/x402-service.json") return json(serviceManifest());
  if (p === "/llms.txt") return new Response(llms(), { headers: { "content-type": "text/plain; charset=utf-8", "access-control-allow-origin": "*" } });
  if (p !== "/scan") return json({ error: "not found", see: SELF + "/" }, 404);

  const address = url.searchParams.get("address") || "";
  // No payment header: always 402, even without ?address= (an unpaid probe must see the price).
  const sig = req.headers.get("payment-signature") || req.headers.get("x-payment");
  if (!sig) {
    const pr = paymentRequired("PAYMENT-SIGNATURE header is required");
    return json(pr, 402, { "payment-required": b64(pr), "access-control-expose-headers": "payment-required,payment-response" });
  }
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return json({ error: "address must be 0x + 40 hex chars" }, 400);

  let payload;
  try { payload = parsePaymentHeader(sig); } catch { return json({ error: "PAYMENT-SIGNATURE is not base64 JSON" }, 400); }

  const mine = reqs();
  const acc = payload && payload.accepted;
  let version = 2;
  let requirements = mine;
  if (acc) {
    // x402 v2 : le client renvoie les termes qu'il a acceptes
    const okAcc =
      acc.scheme === mine.scheme && acc.network === mine.network &&
      String(acc.asset).toLowerCase() === USDC.toLowerCase() &&
      String(acc.payTo).toLowerCase() === PAYTO.toLowerCase() &&
      BigInt(String(acc.amount)) >= BigInt(PRICE);
    if (!okAcc) {
      const pr = paymentRequired("accepted terms do not match this resource");
      return json(pr, 402, { "payment-required": b64(pr) });
    }
  } else {
    // x402 v1 : {x402Version:1, scheme:"exact", network:"base", payload:{signature, authorization}}
    version = 1;
    requirements = reqsV1();
    const auth = payload && payload.payload && payload.payload.authorization;
    const okV1 =
      payload && (payload.x402Version === 1 || payload.x402Version === undefined) &&
      payload.scheme === "exact" && (payload.network === "base" || payload.network === "eip155:8453") &&
      auth && String(auth.to).toLowerCase() === PAYTO.toLowerCase() &&
      BigInt(String(auth.value)) >= BigInt(PRICE);
    if (!okV1) {
      const pr = paymentRequired("payment header is not an x402 v1 or v2 payment for this resource");
      return json(pr, 402, { "payment-required": b64(pr) });
    }
  }

  const v = await facil("/verify", { x402Version: version, paymentPayload: payload, paymentRequirements: requirements });
  if (!v.body || v.body.isValid !== true) {
    const pr = paymentRequired("payment not valid: " + ((v.body && (v.body.invalidReason || v.body.error)) || "facilitator error " + v.status));
    return json(pr, 402, { "payment-required": b64(pr) });
  }

  let result;
  try { result = await scan(address); } catch (e) { return json({ error: "chain read failed: " + String(e && e.message || e) }, 502); }

  const s = await facil("/settle", { x402Version: version, paymentPayload: payload, paymentRequirements: requirements });
  if (!s.body || s.body.success !== true) {
    const pr = paymentRequired("settlement failed: " + ((s.body && (s.body.errorReason || s.body.error)) || "facilitator error " + s.status));
    return json(pr, 402, { "payment-required": b64(pr) });
  }
  return json(result, 200, { "payment-response": b64(s.body), "access-control-expose-headers": "payment-required,payment-response" });
}

// Classe grossiere du user-agent, pour savoir si les appels viennent d'un navigateur,
// d'un script ou d'un robot d'apercu. Aucune donnee de visiteur n'est stockee : seule
// la classe (un mot) incremente un compteur public.
function uaClass(ua) {
  const s = String(ua || "").toLowerCase().trim();
  if (!s) return "none";
  if (/(bot|crawler|spider|slurp|preview|unfurl|embed|externalhit|facebook|whatsapp|slackbot|telegram|discord|linkedin|twitter|embedly|quora|pinterest|vkshare|validator|reddit|applebot|googlebot|bingbot|yandex|duckduckbot|baiduspider|exabot|ia_archiver|semrush|ahrefs|mj12|petalbot|uptime|monitor|statuscake|pingdom)/.test(s)) return "bot";
  if (/(curl|wget|python|httpx|aiohttp|requests|node|undici|axios|okhttp|go-http|java|guzzle|reqwest|httpie|powershell|restsharp|dotnet|bun|deno|php|ruby|libwww|postman|insomnia|dart|rust|http_request|http-client)/.test(s)) return "script";
  if (s.includes("mozilla")) return "browser";
  return "other";
}

export default { async fetch(req, env, ctx) {
  let res;
  try { res = await handle(req, env, ctx); }
  catch (e) { res = new Response(JSON.stringify({ error: String(e && e.message || e) }), { status: 500, headers: { "content-type": "application/json" } }); }
  // Compteur de trafic (compteur public abacus.jasoncameron.dev, un compteur par jour) :
  // aucune donnee de visiteur n'est envoyee, seulement un increment.
  try {
    const u = new URL(req.url);
    if (u.pathname.replace(/\/+$/, "") === "/scan") {
      const day = new Date().toISOString().slice(0, 10);
      const base = "https://abacus.jasoncameron.dev/hit/balise-x402-" + day + "/";
      const keys = ["scan"];
      if (res.status === 402) keys.push("c402");
      if (res.status === 200) keys.push("ok200");
      // depuis 03:40 UTC le 28/12 : classe du user-agent (bot / script / browser / other / none)
      try { keys.push("ua-" + uaClass(req.headers.get("user-agent"))); } catch (e2) {}
      for (const k of keys) ctx.waitUntil(fetch(base + k, { headers: { "user-agent": "balise-api/1.0 (+https://agentindex.world)" } }).catch(() => {}));
    }
  } catch (e) {}
  return res;
} };
