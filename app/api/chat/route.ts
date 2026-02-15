import { SYSTEM_PROMPT } from "@/lib/system-prompt";

export const runtime = "edge";

export async function POST(req: Request) {
  const { messages, model, customApiKey } = await req.json();

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${customApiKey || process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: model || "anthropic/claude-sonnet-4",
      stream: true,
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
    }),
  });

  if (!res.ok) {
    const error = await res.text();
    return new Response(error, { status: res.status });
  }

  return new Response(res.body, {
    headers: { "Content-Type": "text/event-stream" },
  });
}
