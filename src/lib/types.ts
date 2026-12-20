export type Lang = "en" | "ja";

/** One visually checkable requirement extracted from an order. */
export type Condition = {
  en: string;
  ja: string;
  /** The machine inspector's verdict: was it drawn? */
  judge?: boolean;
  noteEn?: string;
  noteJa?: string;
  /** The viewer's verdict, if they disagreed with the inspector. */
  human?: boolean;
  /** Added by the viewer: something the inspector did not check and the picture got wrong. */
  added?: boolean;
};

/** A published entry in the field guide. */
export type Specimen = {
  id: string;
  number: number;
  order: string;
  card?: string;
  titleEn: string;
  titleJa: string;
  conditions: Condition[];
  miss: number;
  model: string;
  judgeModel: string;
  createdAt: string;
  remixOf?: string;
};

/** Events streamed by POST /api/hunt (one JSON object per line). */
export type HuntEvent =
  | { type: "plan"; titleEn: string; titleJa: string; conditions: Condition[] }
  | { type: "image"; src: string; model: string }
  | { type: "judge"; conditions: Condition[] }
  | { type: "done"; id?: string; claim?: string; storable: boolean }
  | { type: "error"; code: string };

export const verdict = (c: Condition) => (c.human ?? c.judge) === true;
export const missCount = (cs: Condition[]) => cs.filter((c) => !verdict(c)).length;
