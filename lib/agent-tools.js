// lib/agent-tools.js
// Tools the SAP AI Core (Claude) agent can call. Anthropic tool format
// ({ name, description, input_schema }) — passed straight to /invoke.
// executeTool() runs the tool and returns a JSON-serialisable result.

export const TOOLS = [
  {
    name: "get_current_datetime",
    description:
      "Get the current date and time from the server clock. Use whenever the user asks what time or date it is, or when you need today's date (e.g. for 'recent' market data).",
    input_schema: {
      type: "object",
      properties: {
        timezone: { type: "string", description: "Optional IANA timezone, e.g. 'Asia/Kolkata' or 'UTC'." },
      },
      required: [],
    },
  },
  {
    name: "web_search",
    description:
      "Search the web for current, factual information — competitors, market size, pricing, trends, recent news. Returns top results with source URLs. Use for anything needing up-to-date or verifiable external data.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "The search query." },
      },
      required: ["query"],
    },
  },
];

export async function executeTool(name, input) {
  try {
    if (name === "get_current_datetime") return getCurrentDatetime(input || {});
    if (name === "web_search") return await webSearch(input || {});
    return { error: `Unknown tool: ${name}` };
  } catch (e) {
    return { error: String(e?.message || e) };
  }
}

function getCurrentDatetime({ timezone } = {}) {
  const now = new Date();
  try {
    const fmt = new Intl.DateTimeFormat("en-US", {
      dateStyle: "full",
      timeStyle: "long",
      ...(timezone ? { timeZone: timezone } : {}),
    });
    return { iso: now.toISOString(), readable: fmt.format(now), timezone: timezone || "server local" };
  } catch {
    return { iso: now.toISOString(), readable: now.toString(), timezone: "server local" };
  }
}

async function webSearch({ query }) {
  if (!process.env.TAVILY_API_KEY) {
    return {
      configured: false,
      note: "Web search is not configured (no TAVILY_API_KEY). Answer from your own knowledge and clearly state the data is not live-verified.",
    };
  }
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
  if (!res.ok) return { configured: true, error: `Tavily ${res.status}: ${await res.text()}` };
  const data = await res.json();
  return {
    configured: true,
    query,
    results: (data.results || []).map((r) => ({
      title: r.title,
      url: r.url,
      content: String(r.content || "").slice(0, 500),
    })),
  };
}
