import type { Condition, Specimen } from "../types";

/** Public view of a stored specimen document (never exposes the claim hash or prompt internals). */
export function toPublic(d: Record<string, unknown>): Specimen | null {
  if (typeof d.number !== "number" || typeof d.listed !== "number") return null;
  const conditions = (Array.isArray(d.conditions) ? d.conditions : []) as Condition[];
  return {
    id: String(d.id),
    number: d.number,
    order: String(d.order ?? ""),
    card: typeof d.card === "string" ? d.card : undefined,
    titleEn: String(d.titleEn ?? ""),
    titleJa: String(d.titleJa ?? ""),
    conditions: conditions.map((c) => ({
      en: c.en,
      ja: c.ja,
      judge: c.judge === true,
      human: typeof c.human === "boolean" ? c.human : undefined,
      noteEn: c.noteEn,
      noteJa: c.noteJa,
      added: c.added === true ? true : undefined,
    })),
    miss: Number(d.miss ?? 0),
    model: String(d.model ?? ""),
    judgeModel: String(d.judgeModel ?? ""),
    createdAt: String(d.publishedAt ?? d.createdAt ?? ""),
    remixOf: typeof d.remixOf === "string" ? d.remixOf : undefined,
  };
}
