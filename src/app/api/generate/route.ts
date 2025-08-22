import { env } from "@/env.js";

type RatioKey = "1:1" | "3:4" | "4:3" | "9:16" | "16:9";

type Payload = {
  prompt: string;
  cfg?: number;
  steps?: number;
  seed?: number;
  ratio?: RatioKey;
  imageUrl?: string | null;
  hires?: boolean;
};

const SIZE_MAP: Record<RatioKey, { width: number; height: number }> = {
  "1:1": { width: 1024, height: 1024 },
  "3:4": { width: 768, height: 1024 },
  "4:3": { width: 1024, height: 768 },
  "9:16": { width: 704, height: 1248 },
  "16:9": { width: 1248, height: 704 },
};

const FAL_ENDPOINT = "https://fal.run/fal-ai/flux/schnell";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Payload;
    const {
      prompt,
      cfg = 7.5,
      steps = 30,
      seed = Math.floor(Math.random() * 1_000_000_000),
      ratio = "1:1",
      imageUrl,
      hires,
    } = body;

    if (!prompt || typeof prompt !== "string") {
      return new Response(JSON.stringify({ error: "INVALID_PROMPT" }), {
        status: 400,
      });
    }

    const rk = (ratio ?? "1:1") as RatioKey;
    const { width, height } = SIZE_MAP[rk];

    const input: Record<string, unknown> = {
      prompt,
      num_inference_steps: steps,
      guidance_scale: cfg,
      seed,
      image_size: { width, height },
    };

    if (imageUrl) input.image_url = imageUrl;
    if (hires) input.enable_hr = true;

    const resp = await fetch(FAL_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Key ${env.FAL_KEY}`,
      },
      body: JSON.stringify({ input }),
    });

    if (!resp.ok) {
      const txt = await resp.text().catch(() => "");
      return new Response(
        JSON.stringify({
          error: "FAL_HTTP_ERROR",
          status: resp.status,
          body: txt,
        }),
        {
          status: 502,
        }
      );
    }

    const result: any = await resp.json();

    const url: string | undefined =
      result?.images?.[0]?.url ??
      result?.image?.url ??
      (Array.isArray(result?.output) ? result.output[0]?.url : undefined) ??
      result?.output?.image?.url;

    if (!url) {
      return new Response(
        JSON.stringify({ error: "NO_IMAGE_URL_FROM_FAL", raw: result }),
        {
          status: 502,
        }
      );
    }

    return Response.json({ url, meta: { seed, steps, cfg, ratio: rk } });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: "FAL_GENERATION_ERROR",
        message: err instanceof Error ? err.message : String(err),
      }),
      { status: 500 }
    );
  }
}
