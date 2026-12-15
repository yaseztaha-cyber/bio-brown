/**
 * Server-side multimodal interpretation of a cauliflower photo.
 *
 * Provider-agnostic (OpenAI-compatible Chat Completions with vision). Disabled until configured:
 *   AI_API_KEY        (or OPENAI_API_KEY)  — secret, server only
 *   AI_BASE_URL       optional, default https://api.openai.com/v1
 *   AI_VISION_MODEL   optional, default gpt-4o-mini
 * The key is never sent to the browser. Without a key this route reports `configured: false`
 * and never fabricates an analysis.
 */
export const dynamic = "force-dynamic";

const CATEGORIES = ["Bright white", "Slight cream coloration", "Visible yellowing", "Noticeable discoloration", "Severe visible deterioration", "Uncertain"] as const;

function config() {
  const key = process.env.AI_API_KEY || process.env.OPENAI_API_KEY || "";
  return {
    key,
    base: (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, ""),
    model: process.env.AI_VISION_MODEL || "gpt-4o-mini",
  };
}

export async function GET() {
  const c = config();
  return Response.json({ configured: Boolean(c.key), model: c.key ? c.model : null });
}

const SYSTEM = `You assess photographs of cauliflower for a school food-packaging project. Describe ONLY what is visible.
Rules: never state or imply firmness/texture from a photo; never say the food is safe or unsafe to eat; never name microbial species or causes for spots; if the image is not a cauliflower, is too dark/blurred/overexposed, or you are not confident, set category to "Uncertain" and explain in uncertainReason; do not invent findings.
Reply with a single JSON object: {"category": one of ${JSON.stringify(CATEGORIES)}, "confidence": "low"|"moderate"|"high", "isCauliflower": boolean, "visibleDiscolouration": string, "yellowingOrBrowning": string, "surfaceSpots": string, "wetnessOrCondensation": string, "imageQuality": string, "observations": string[] (max 5), "uncertainReason": string|null}`;

const clip = (v: unknown, n = 280) => (typeof v === "string" ? v.slice(0, n) : "");

export async function POST(req: Request) {
  const c = config();
  if (!c.key) {
    return Response.json(
      { configured: false, message: "No multimodal AI provider is configured on the server. Local pixel analysis only." },
      { status: 501 },
    );
  }
  let body: { image?: string; metrics?: unknown; context?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const image = body.image;
  if (typeof image !== "string" || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image) || image.length > 5_000_000) {
    return Response.json({ error: "A JPEG/PNG/WEBP data URL under ~3.5 MB is required." }, { status: 400 });
  }
  try {
    const res = await fetch(`${c.base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${c.key}` },
      signal: AbortSignal.timeout(40_000),
      body: JSON.stringify({
        model: c.model,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Local pixel measurements (for context only, may be wrong): ${JSON.stringify(body.metrics ?? {}).slice(0, 1500)}. Selected experiment context: ${JSON.stringify(body.context ?? {}).slice(0, 600)}.`,
              },
              { type: "image_url", image_url: { url: image, detail: "low" } },
            ],
          },
        ],
      }),
    });
    if (!res.ok) return Response.json({ configured: true, error: `Provider returned HTTP ${res.status}` }, { status: 502 });
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const parsed = JSON.parse(json.choices?.[0]?.message?.content ?? "{}") as Record<string, unknown>;
    const category = CATEGORIES.includes(parsed.category as (typeof CATEGORIES)[number]) ? (parsed.category as string) : "Uncertain";
    const conf = ["low", "moderate", "high"].includes(parsed.confidence as string) ? (parsed.confidence as string) : "low";
    return Response.json({
      configured: true,
      source: "ai-model",
      model: c.model,
      result: {
        category,
        confidence: conf,
        isCauliflower: parsed.isCauliflower !== false,
        visibleDiscolouration: clip(parsed.visibleDiscolouration),
        yellowingOrBrowning: clip(parsed.yellowingOrBrowning),
        surfaceSpots: clip(parsed.surfaceSpots),
        wetnessOrCondensation: clip(parsed.wetnessOrCondensation),
        imageQuality: clip(parsed.imageQuality),
        observations: Array.isArray(parsed.observations) ? parsed.observations.slice(0, 5).map((o) => clip(o)) : [],
        uncertainReason: parsed.uncertainReason ? clip(parsed.uncertainReason) : null,
      },
    });
  } catch {
    return Response.json({ configured: true, error: "The AI provider could not be reached or returned an unreadable answer." }, { status: 502 });
  }
}
