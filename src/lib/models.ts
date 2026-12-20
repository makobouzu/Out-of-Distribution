/**
 * The image models a visitor can order from. The key is stored with each specimen and used for the
 * per-model field-guide index (`lm_<key>`) and the per-model counters (`<key>_n`, `<key>_miss`).
 * To add a model: add a line here (and, if its API differs, a branch in server/gateway.ts draw()).
 */
export type ModelKey = "flux" | "nano" | "gpt";
/** usd: approximate price of one picture on AI Gateway (list price, December 2026), used only for the admin estimate. */
export type ImageModel = { key: ModelKey; id: string; name: string; maker: string; via: "images" | "chat"; usd: number };

export const MODELS: ImageModel[] = [
  { key: "flux", id: "bfl/flux-3-image-klein", name: "FLUX 3 Klein", maker: "Black Forest Labs", via: "images", usd: 0.009 },
  { key: "nano", id: "google/gemini-3.1-flash-image", name: "Nano Banana 2", maker: "Google", via: "chat", usd: 0.067 },
  { key: "gpt", id: "openai/gpt-image-2", name: "GPT Image 2", maker: "OpenAI", via: "images", usd: 0.05 },
];

/** reading the order and inspecting the picture (Gemini 3 Flash), per picture, approximate */
export const TEXT_USD = 0.003;

export const DEFAULT_MODEL: ModelKey = "flux";
export const modelByKey = (k: unknown) => MODELS.find((m) => m.key === k);
/** Finds the entry for a stored model id (older specimens store only the id). */
export const modelById = (id: unknown) => MODELS.find((m) => m.id === id);
export const LISTED_FIELDS = MODELS.map((m) => `lm_${m.key}`);
