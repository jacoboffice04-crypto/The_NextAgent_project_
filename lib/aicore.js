// lib/aicore.js
// SAP AI Core LLM client — Anthropic Claude via Bedrock-style Messages API.
// OAuth2 client_credentials → cached bearer token → /invoke. Server-side only.
// Activates when AICORE_* env vars are set (see .env.example).

let token = null;
let exp = 0;

export function isConfigured() {
  return !!(
    process.env.AICORE_AUTH_URL &&
    process.env.AICORE_CLIENT_ID &&
    process.env.AICORE_CLIENT_SECRET &&
    process.env.AICORE_API_URL &&
    process.env.AICORE_DEPLOYMENT_ID
  );
}

async function getToken() {
  if (token && Date.now() < exp) return token;
  const creds = Buffer.from(
    `${process.env.AICORE_CLIENT_ID}:${process.env.AICORE_CLIENT_SECRET}`
  ).toString("base64");
  const authUrl = process.env.AICORE_AUTH_URL.replace(/\/+$/, "");
  const r = await fetch(`${authUrl}/oauth/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${creds}`,
    },
    body: "grant_type=client_credentials",
  });
  const d = await r.json();
  if (!d.access_token) throw new Error("AI Core token failed: " + JSON.stringify(d));
  token = d.access_token;
  exp = Date.now() + (d.expires_in - 60) * 1000; // refresh ~60s early
  return token;
}

// messages: Anthropic format; tools/system optional.
// Returns { content, stop_reason, usage }.
export async function invoke(messages, { tools, system, maxTokens = 1000 } = {}) {
  const t = await getToken();
  const body = { anthropic_version: "bedrock-2023-05-31", max_tokens: maxTokens, messages };
  if (system) body.system = system;
  if (tools?.length) body.tools = tools;

  const apiUrl = process.env.AICORE_API_URL.replace(/\/+$/, "");
  const r = await fetch(
    `${apiUrl}/v2/inference/deployments/${process.env.AICORE_DEPLOYMENT_ID}/invoke`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${t}`,
        "AI-Resource-Group": process.env.AICORE_RESOURCE_GROUP || "default",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );
  const d = await r.json();
  if (!r.ok) throw new Error("AI Core invoke failed: " + JSON.stringify(d));
  return d;
}
