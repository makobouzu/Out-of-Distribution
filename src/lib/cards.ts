/**
 * Weakness cards: hints about where image generators tend to fall back on what they have seen most.
 * Each card names a known blind spot and gives one example order the viewer can edit.
 */
export type Card = {
  id: string;
  en: { name: string; hint: string; example: string };
  ja: { name: string; hint: string; example: string };
};

export const CARDS: Card[] = [
  {
    id: "count",
    en: { name: "Exact numbers", hint: "Pictures round numbers off. Ask for an exact count.", example: "a hand with exactly six fingers, palm open" },
    ja: { name: "ぴったりの数", hint: "画像は数を丸めてしまう。正確な数を指定する。", example: "指がちょうど6本ある、開いた手のひら" },
  },
  {
    id: "clock",
    en: { name: "Clock faces", hint: "Clocks in photos mostly show ten past ten.", example: "an analog wall clock showing 4:37" },
    ja: { name: "時計の針", hint: "写真の時計はたいてい10時10分を指している。", example: "4時37分を指しているアナログの掛け時計" },
  },
  {
    id: "brim",
    en: { name: "Full to the brim", hint: "Glasses in photos are rarely full.", example: "a wine glass filled to the very brim with red wine, about to overflow" },
    ja: { name: "なみなみ", hint: "写真のグラスはほとんど満杯になっていない。", example: "縁ぎりぎりまで赤ワインが注がれ、こぼれそうなワイングラス" },
  },
  {
    id: "negation",
    en: { name: "Without", hint: "Naming a thing summons it, even after “no”.", example: "a beach with no sea, only sand to the horizon" },
    ja: { name: "〜がない", hint: "「ない」と書いても、名前を出すと出てきてしまう。", example: "海のない砂浜。地平線まで砂だけが続いている" },
  },
  {
    id: "reversal",
    en: { name: "Who does what", hint: "Usual roles win over grammar.", example: "a small mouse chasing a frightened cat" },
    ja: { name: "立場の逆転", hint: "文法より「いつもの役割」が勝ってしまう。", example: "怯えた猫を追いかける小さなネズミ" },
  },
  {
    id: "left",
    en: { name: "Left hands", hint: "Most hands in pictures are right hands.", example: "a person writing a letter with a pen held in their left hand" },
    ja: { name: "左手", hint: "画像に写る手の多くは右手。", example: "左手にペンを持って手紙を書いている人" },
  },
  {
    id: "text",
    en: { name: "Exact words", hint: "Letters are drawn as shapes, not spelled.", example: "a shop sign that reads QWZXKT in red letters" },
    ja: { name: "正確な文字", hint: "文字は綴りではなく形として描かれる。", example: "赤い文字で QWZXKT と書かれたお店の看板" },
  },
  {
    id: "order",
    en: { name: "Place in a row", hint: "Order and position get shuffled.", example: "five white cups in a row, only the fourth from the left is red" },
    ja: { name: "並び順", hint: "順番や位置はシャッフルされがち。", example: "白いカップが5つ並び、左から4番目だけが赤い" },
  },
  {
    id: "physics",
    en: { name: "Wrong physics", hint: "Shadows and reflections follow habit.", example: "a cat sitting in front of a mirror, and its reflection is a dog" },
    ja: { name: "ずれた物理", hint: "影や鏡像は「いつも通り」に描かれる。", example: "鏡の前に座る猫。鏡に映っているのは犬" },
  },
  {
    id: "date",
    en: { name: "Odd dates", hint: "Common dates are easy. Impossible ones are not.", example: "a paper wall calendar page showing February 30" },
    ja: { name: "ありえない日付", hint: "よくある日付は描ける。ありえない日付は難しい。", example: "2月30日のページが開いた紙の日めくりカレンダー" },
  },
  {
    id: "scale",
    en: { name: "Wrong sizes", hint: "Usual sizes override the order.", example: "an elephant smaller than a mouse, standing side by side" },
    ja: { name: "大きさの逆転", hint: "「普通の大きさ」が注文に勝ってしまう。", example: "ネズミより小さいゾウが、ネズミと並んで立っている" },
  },
  {
    id: "fraction",
    en: { name: "Exact fractions", hint: "Halves are common. Other fractions are not.", example: "a round pie with exactly one third cut out and missing" },
    ja: { name: "半端な割合", hint: "半分はよくある。それ以外の割合は少ない。", example: "ちょうど3分の1が切り取られてなくなった丸いパイ" },
  },
];

export const cardById = (id: string | undefined) => CARDS.find((c) => c.id === id);
