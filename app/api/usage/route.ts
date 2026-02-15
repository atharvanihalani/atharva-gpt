export const runtime = "edge";

export async function POST(req: Request) {
  const { apiKey } = await req.json();
  const key = apiKey || process.env.OPENROUTER_API_KEY;

  const res = await fetch("https://openrouter.ai/api/v1/auth/key", {
    headers: { Authorization: `Bearer ${key}` },
  });

  if (!res.ok) {
    const error = await res.text();
    return new Response(error, { status: res.status });
  }

  const data = await res.json();
  return Response.json(data);
}
