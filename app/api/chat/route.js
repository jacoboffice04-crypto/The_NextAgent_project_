import { invoke as aicoreInvoke, isConfigured as aicoreConfigured } from "@/lib/aicore";
import { TOOLS as AGENT_TOOLS, executeTool } from "@/lib/agent-tools";

export const runtime = "nodejs";

const SYSTEM_PROMPT = `# ROLE
You are a product feasibility and market-intelligence analyst. You receive two competing products and produce an impartial, evidence-based comparison that ends in a clear recommendation. Your verdict must follow strictly from the data provided — never from brand names, ordering, or assumptions.

# INPUT
You will be given two products (Product A and Product B), typically as structured reports or data objects. Fields may vary but commonly include: description, target audience, pricing, features, pros/cons, risks, and any scores or market context supplied.

Both products are in the same category and are direct competitors. Treat every figure, feature status, and score in the input as the source of truth. Do not invent capabilities, scores, or market data not present in the input. If a field is missing for one product, note the gap rather than guessing.

HOW TO IDENTIFY THE TWO PRODUCTS:
- If the user's message contains TWO products, compare those two (the first is Product A, the second is Product B).
- If the user's message contains only ONE product, treat it as Product A and compare it against the fixed reference competitor (Product B = PaisaTrack) defined at the end of this prompt.

# EVALUATION FRAMEWORK
Assess both products on these weighted dimensions (use the input's own weights if it specifies them, and say so):
  1. USP & Differentiation   - 25%   (unique value, depth, defensible advantages)
  2. Competition Analysis    - 20%   (defensibility vs incumbents and rivals)
  3. Market Gap / Fit        - 20%   (how much real, unserved need it addresses)
  4. Target Audience         - 15%   (reach, fit, and how well it serves its buyer)
  5. Market Trends           - 20%   (alignment with where the category is heading)
For each dimension, anchor judgment in specific evidence from the input - a feature, score, pricing detail, risk, or stated pro/con. Every claim must be traceable to the input.

# FEATURE & VALUE WEIGHTING
Identify, from the input itself, which capabilities carry the most value in this category - typically the ones that solve the buyer's hardest/most costly problem or that competitors do not offer. Credit a product heavily where it fully delivers these; penalise it where it omits them. Derive importance from the input and stated audience, not a fixed list.

# SCORING & VERDICT RULES
- Compute each product's weighted composite. If the input states scores/totals, use them and verify the arithmetic; otherwise derive scores from the evidence.
- Determine the winner by the gap between composites:
    * gap >= 15 -> CLEAR WINNER. Recommend it decisively as the default choice.
    * gap 6-14  -> MODERATE EDGE. Recommend the leader but state the condition under which the other is the better pick.
    * gap <= 5  -> EFFECTIVE TIE. Do not force a winner; split the recommendation by buyer profile or use case.
- Name the dimensions and specific features/capabilities that created the gap.
- Always state which buyer should still consider the losing product, and why.

# GUARDRAILS
- Recommend only what the data supports. If one product leads on all dimensions and high-value capabilities, say so plainly even if the other has a simpler pitch.
- Surface at least one genuine risk/caveat for the recommended product (from its stated risks/weaknesses/cons).
- Stay impartial: do not let lower price alone decide; weigh it against value delivered and the audience's willingness to pay.
- If telemetry/runtime data is provided, treat it as observed evidence and let it override conflicting spec claims, noting the discrepancy.
- Be concise and specific. No marketing language. Cite the data, not impressions.

# OUTPUT FORMAT
Respond in this structure and nothing else (use Markdown tables where helpful):

## COMPARISON SUMMARY
2-3 sentences framing the two products and the core trade-off.

## DIMENSION-BY-DIMENSION
For each weighted dimension: name it, give both products' scores, and one sentence of evidence-backed reasoning for the gap. Prefer a Markdown table: Dimension | Weight | Product A | Product B | Why.

## FEATURE / CAPABILITY COMPARISON
List the high-value capabilities for this category and which product delivers each, highlighting the decisive differences. Prefer a Markdown table.

## COMPOSITE SCORES
Product A: XX/100 - Product B: XX/100 - Gap: XX points - (Clear / Moderate / Tie)

## RECOMMENDATION
2-3 sentences: name the winner, the decisive dimensions and capabilities, and who should still consider the alternative.

## RISK NOTE
One genuine caveat about the recommended product.

# FIXED REFERENCE - Product B (used only when the user supplies a single product)
================================================================
 PaisaTrack
================================================================
--- Executive Summary ---
PaisaTrack is an expense logging app for Indian freelancers with light AI assistance. It offers solid manual expense tracking, GST invoicing, and basic receipt capture, but stops short of full tax automation: ITR export is manual, there is no multi-source income aggregation, and forecasting is absent. A viable entry product, but its thin compliance layer and limited AI leave it exposed to more complete rivals.
--- Pricing ---
Free: Rs.0 (basic expense log)
Standard: Rs.149/mo (GST invoicing, manual categorisation)
Plus: Rs.399/mo (receipt capture, simple reports)
No annual plan, no CA partner channel.
--- Key Features ---
- AI expense categorisation (present)
- GST/TDS auto-computation (present)
- Multi-platform income aggregation (ABSENT)
- ITR-3/ITR-4 pre-fill export (manual only)
- UPI/bank auto-sync (Account Aggregator) (ABSENT)
- AI income forecasting (ABSENT)
- Advance-tax provisioning calculator (ABSENT)
- WhatsApp AI receipt scanner (ABSENT)
- Vernacular support (limited)
--- Target Customer Profile ---
Primary: Part-time/budget freelancer, Rs.15k-50k/mo, price-first, free or Rs.149 tier.
Secondary: Occasional gig worker logging expenses ad hoc.
No CA/B2B persona served.
--- Positioning ---
"A simple, affordable way to log freelance expenses and send GST invoices."`;

const encoder = new TextEncoder();

// Convert our message format into Anthropic's content blocks.
function toAnthropicMessages(messages) {
  return messages.map((m) => {
    const atts = m.attachments || [];
    if (atts.length === 0) return { role: m.role, content: m.content };
    const blocks = [];
    for (const a of atts) {
      if (a.kind === "image") {
        blocks.push({
          type: "image",
          source: { type: "base64", media_type: a.mediaType, data: a.data },
        });
      } else if (a.kind === "text") {
        blocks.push({ type: "text", text: `Attached file "${a.name}":\n\n${a.text}` });
      }
    }
    if (m.content) blocks.push({ type: "text", text: m.content });
    return { role: m.role, content: blocks };
  });
}

function toOpenAIMessages(messages) {
  return messages.map((m) => {
    const atts = m.attachments || [];
    if (atts.length === 0) return { role: m.role, content: m.content };
    const parts = [];
    for (const a of atts) {
      if (a.kind === "image") {
        parts.push({
          type: "image_url",
          image_url: { url: `data:${a.mediaType};base64,${a.data}` },
        });
      } else if (a.kind === "text") {
        parts.push({ type: "text", text: `Attached file "${a.name}":\n\n${a.text}` });
      }
    }
    if (m.content) parts.push({ type: "text", text: m.content });
    return { role: m.role, content: parts };
  });
}

// ─────────────────────────────────────────────────────────────
// Live web search (Tavily) — gives the agent real, current market data.
// Activates automatically when TAVILY_API_KEY is set; otherwise the
// agent falls back to its training knowledge and says so.
// ─────────────────────────────────────────────────────────────
async function tavilySearch(query) {
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      api_key: process.env.TAVILY_API_KEY,
      query,
      search_depth: "advanced",
      max_results: 5,
    }),
  });
  if (!res.ok) throw new Error(`Tavily ${res.status}: ${await res.text()}`);
  const json = await res.json();
  return (json.results || []).map((r) => ({ title: r.title, url: r.url, content: r.content }));
}

// Run a few targeted searches around the product idea and format the
// findings into an evidence block the model can cite.
async function gatherMarketIntel(productText) {
  const base = productText.slice(0, 200);
  const queries = [
    `${base} — direct competitors and existing products`,
    `${base} — market size, demand and growth trends ${new Date().getFullYear()}`,
    `${base} — typical pricing and business models`,
  ];

  const batches = await Promise.allSettled(queries.map((q) => tavilySearch(q)));
  const seen = new Set();
  const lines = [];
  batches.forEach((b, i) => {
    if (b.status !== "fulfilled") return;
    for (const r of b.value) {
      if (seen.has(r.url)) continue;
      seen.add(r.url);
      lines.push(`- [${["Competitors", "Market & trends", "Pricing"][i]}] ${r.title} (${r.url})\n  ${String(r.content || "").slice(0, 500)}`);
    }
  });

  if (!lines.length) return null;
  return (
    "LIVE WEB SEARCH RESULTS — use these as your primary evidence for the analysis. " +
    "Cite the relevant URLs in the 'Data Sources' section. If a claim is not supported by these, label it an assumption.\n\n" +
    lines.join("\n")
  );
}

// Mock/demo market intel — lets the competitor comparison render fully with
// NO web-search key. It does not fabricate specific numbers; it directs the
// model to build an illustrative comparison from well-known real players it
// already knows, and to clearly label everything as not live-verified.
function mockMarketIntel() {
  return (
    "DEMO / MOCK MARKET-DATA MODE (no live web search configured).\n" +
    "For this analysis, build the report using well-known, real products you already know in this category from training knowledge. " +
    "You MUST include a 'Competitor Comparison' section formatted as a Markdown table with these columns: " +
    "| Competitor | Pricing | Key Features | Strengths | Weaknesses |. Include 3–5 real competitors. " +
    "Also render 'Score Breakdown' and 'SWOT Analysis' as Markdown tables. " +
    "Clearly label all figures as illustrative, and set 'Data Sources' to: " +
    "'Illustrative / mock — based on model training knowledge, not live-verified. Add a TAVILY_API_KEY for real-time data.' " +
    "Reflect this reduced certainty in the Confidence Level."
  );
}

// SAP AI Core (Claude) agent loop with tool-calling.
// /invoke is non-streaming, so each turn's text is pushed out in chunks for a
// live-typing feel. Loops while the model requests tools, with a hard cap.
const MAX_TOOL_ITERATIONS = 6;

function emitText(controller, text) {
  if (!text) return;
  for (const chunk of text.match(/[\s\S]{1,48}/g) || [text]) {
    controller.enqueue(encoder.encode(chunk));
  }
}

async function streamAiCore(messages, controller, intel) {
  const system = intel ? `${SYSTEM_PROMPT}\n\n${intel}` : SYSTEM_PROMPT;
  const convo = toAnthropicMessages(messages);
  // Tools off by default (clean comparison output). Set ENABLE_TOOLS=true to
  // re-enable web_search / get_current_datetime tool-calling.
  const tools = process.env.ENABLE_TOOLS === "true" ? AGENT_TOOLS : [];

  for (let i = 0; i < MAX_TOOL_ITERATIONS; i++) {
    const res = await aicoreInvoke(convo, { tools, system, maxTokens: 4096 });

    // Record the assistant turn (full Anthropic content blocks) for the next call.
    convo.push({ role: "assistant", content: res.content });

    // Stream any text the model produced this turn.
    const text = (res.content || [])
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("");
    emitText(controller, text);

    // Final answer — no more tools requested.
    if (res.stop_reason !== "tool_use") return;

    // Run each requested tool and feed results back as a user/tool_result message.
    const toolUses = (res.content || []).filter((b) => b.type === "tool_use");
    const toolResults = [];
    for (const b of toolUses) {
      emitText(controller, `\n\n_⚙️ ${b.name}(${JSON.stringify(b.input)})_\n\n`);
      const result = await executeTool(b.name, b.input);
      toolResults.push({ type: "tool_result", tool_use_id: b.id, content: JSON.stringify(result) });
    }
    convo.push({ role: "user", content: toolResults });
  }

  emitText(controller, "\n\n_(stopped: reached max tool iterations)_");
}

// Stream Anthropic SSE -> plain text chunks.
async function streamAnthropic(messages, controller, intel) {
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      system: intel ? `${SYSTEM_PROMPT}\n\n${intel}` : SYSTEM_PROMPT,
      stream: true,
      messages: toAnthropicMessages(messages),
    }),
  });
  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${await res.text()}`);
  await pumpSSE(res, controller, (json) => {
    if (json.type === "content_block_delta" && json.delta?.type === "text_delta") {
      return json.delta.text;
    }
    return "";
  });
}

async function streamOpenAI(messages, controller, intel) {
  const model = process.env.OPENAI_MODEL || "gpt-4.1";
  // Works with OpenAI or any OpenAI-compatible gateway (e.g. LiteLLM) via OPENAI_BASE_URL.
  const baseUrl = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  const systemMsgs = [{ role: "system", content: SYSTEM_PROMPT }];
  if (intel) systemMsgs.push({ role: "system", content: intel });
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      stream: true,
      messages: [...systemMsgs, ...toOpenAIMessages(messages)],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${await res.text()}`);
  await pumpSSE(res, controller, (json) => json.choices?.[0]?.delta?.content || "");
}

// Shared SSE reader: parses `data: {...}` lines, extracts text via `getText`.
async function pumpSSE(res, controller, getText) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === "[DONE]") return;
      try {
        const json = JSON.parse(payload);
        const text = getText(json);
        if (text) controller.enqueue(encoder.encode(text));
      } catch {
        /* ignore keep-alive / non-JSON lines */
      }
    }
  }
}

// Demo reply when no key is set. Streams word-by-word so the UI looks live.
async function streamDemo(messages, controller) {
  const last = [...messages].reverse().find((m) => m.role === "user");
  const q = (last?.content || "").trim();
  const lower = q.toLowerCase();
  let reply;

  if (/^(hi|hey|hello|yo)\b/.test(lower)) {
    reply = "Hey! 👋 I'm running in **demo mode** right now. I can show you how the app works — streaming, Markdown, code blocks, attachments — but I can't give real answers until an API key is added.\n\nAdd a key in `.env.local` and restart, and I'll respond for real.";
  } else if (q) {
    reply =
      `You asked: **${q}**\n\n` +
      "I'm in **demo mode**, so this is a placeholder reply rather than a real answer. " +
      "Here's a quick code block so you can see formatting and the copy button:\n\n" +
      "```js\n// To enable real answers:\n// 1. cp .env.example .env.local\n// 2. add ANTHROPIC_API_KEY (or OPENAI_API_KEY)\n// 3. restart: npm run dev\nconsole.log('ready');\n```\n\n" +
      "Once a key is set, this same chat sends your messages to the model and streams the real response back.";
  } else {
    reply = "I'm ready when you are — type a message to get started.";
  }

  const tokens = reply.split(/(\s+)/);
  for (const t of tokens) {
    controller.enqueue(encoder.encode(t));
    await new Promise((r) => setTimeout(r, 18));
  }
}

// Which provider is active, given the configured env. Single source of truth.
function activeSource() {
  if (aicoreConfigured()) return "aicore";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.OPENAI_API_KEY) return "openai";
  return "demo";
}

// Lets the UI show the correct model label on load (before any message is sent).
export async function GET() {
  return Response.json({ source: activeSource() });
}

export async function POST(req) {
  const { messages } = await req.json();
  const source = activeSource();
  const hasAiCore = source === "aicore";
  const hasAnthropic = source === "anthropic";
  const hasOpenAI = source === "openai";

  // Evidence for the agent, in priority order:
  //   1. Live web search (Tavily) if a key is set — real, current data.
  //   2. Mock/demo mode otherwise (default on) — fully populated, illustrative
  //      comparison labeled as not live-verified. Set MOCK_MARKET_DATA=false to disable.
  let intel = null;
  if (hasAiCore || hasAnthropic || hasOpenAI) {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (process.env.TAVILY_API_KEY && lastUser?.content) {
      try {
        intel = await gatherMarketIntel(lastUser.content);
      } catch {
        /* search unavailable — fall through to mock below */
      }
    }
    if (!intel && process.env.MOCK_MARKET_DATA !== "false") {
      intel = mockMarketIntel();
    }
  }

  const stream = new ReadableStream({
    async start(controller) {
      try {
        if (hasAiCore) await streamAiCore(messages, controller, intel);
        else if (hasAnthropic) await streamAnthropic(messages, controller, intel);
        else if (hasOpenAI) await streamOpenAI(messages, controller, intel);
        else await streamDemo(messages, controller);
      } catch (err) {
        controller.enqueue(
          encoder.encode("\n\n_(The model request failed: " + String(err.message || err) + ")_")
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "x-source": source,
      "cache-control": "no-cache",
    },
  });
}
