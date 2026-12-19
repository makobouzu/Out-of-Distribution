import type { Lang } from "./types";

export const SITE_TITLE = "Out of Distribution";
export const SITE_DESCRIPTION = "A field guide to the pictures AI cannot draw. Order one, let a machine draw it and another machine inspect it.";

const en = {
  lang: "日本語",
  about: "About",
  close: "Close",
  back: "Back",
  subtitle: "A field guide to what AI cannot draw",
  lead: "Image generators draw what they have seen most. Order something they have rarely seen, and catch the picture they get wrong.",
  collected: (n: number) => (n === 1 ? "1 specimen collected" : `${n} specimens collected`),
  hunt: "Go hunting",
  guide: "Field guide",

  deckTitle: "Pick a weakness",
  deckNote: "Each card is a known blind spot. Use one as a starting point.",
  useCard: "Use this card",
  free: "Write freely",
  prev: "Previous card",
  next: "Next card",

  orderTitle: "Your order",
  orderNote: "Change the example. The rarer the picture, the likelier the miss.",
  orderPlaceholder: "Describe a picture in one sentence…",
  submit: "Order the picture",
  remixing: (n: number) => `Remix of No. ${pad(n)}`,

  stepRead: "Reading the order",
  stepDraw: "Drawing",
  stepInspect: "Inspecting",
  willCheck: "The inspector will check:",

  missed: "Out of distribution",
  drawn: "Drawn as ordered",
  missOf: (m: number, n: number) => `Missed ${m} of ${n}`,
  judge: "Inspector",
  you: "You",
  disagree: "Tap a line if you disagree with the inspector.",
  publish: "Add to the field guide",
  publishing: "Adding…",
  stranger: "Make it stranger",
  edit: "Edit the order",
  offlineNote: "The field guide is offline, so this picture cannot be kept.",
  added: (n: number) => `Added as specimen No. ${pad(n)}`,
  again: "Hunt again",
  seeGuide: "See the field guide",

  guideTitle: "Field guide",
  empty: "No specimens yet. Be the first to catch one.",
  offline: "The field guide is not connected yet.",
  newer: "Newer",
  older: "Older",
  orderLabel: "Order",
  drawnBy: "Drawn by",
  inspectedBy: "Inspected by",
  disputed: "you overruled the inspector",
  remix: "Remix",
  report: "Report",
  reported: "Reported",
  reportConfirm: "Report this picture as inappropriate?",

  errors: {
    rejected: "This order cannot be drawn here. Try another.",
    unclear: "The order was unclear. Try describing one picture.",
    busy: "The machines are busy. Try again in a moment.",
    slow_down: "Too many orders. Wait a few minutes.",
    closed_today: "Today’s supply of pictures has run out. Come back tomorrow.",
    bad_order: "Write between 4 and 200 characters.",
    no_gateway: "The image service is not connected.",
    no_credit: "The image service has no credit left for this model.",
    forbidden: "This request was refused.",
    refused: "The image service refused this order. Try another.",
    drawn: "Nothing was missed, so there is nothing to add.",
    offline: "The field guide is offline.",
    default: "Something went wrong. Try again.",
  } as Record<string, string>,

  aboutTitle: "Out of Distribution",
  aboutBody: [
    "Generative AI is good at drawing what it has seen many times. Ask for something outside that experience — a clock at 4:37, a glass filled to the brim, a hand with six fingers — and it quietly draws the familiar version instead.",
    "Here you write the order. One machine draws it; a second machine inspects the picture against your order, line by line. If the drawing misses, it becomes a specimen in this field guide, labelled with the model that failed and the day it happened.",
    "The inspector is a machine too, and it can be wrong. You may overrule it. Both verdicts are kept.",
    "Models improve. Specimens that one day get drawn correctly will mark the date the edge of the distribution moved.",
  ],
  credits: "Makoto Amano, 2026",
};

const ja: typeof en = {
  lang: "English",
  about: "作品について",
  close: "閉じる",
  back: "戻る",
  subtitle: "AIが描けないものの図鑑",
  lead: "画像生成AIは、見たことの多いものを描く。見たことの少ないものを注文して、描き損じた一枚を捕まえよう。",
  collected: (n: number) => `採集された標本 ${n} 点`,
  hunt: "採集に行く",
  guide: "図鑑を見る",

  deckTitle: "弱点を選ぶ",
  deckNote: "カードはAIの知られた死角。出発点として使ってください。",
  useCard: "このカードを使う",
  free: "自由に書く",
  prev: "前のカード",
  next: "次のカード",

  orderTitle: "注文",
  orderNote: "例文を書き換えてください。珍しい絵ほど、描き損じやすくなります。",
  orderPlaceholder: "描いてほしい絵を一文で…",
  submit: "この絵を注文する",
  remixing: (n: number) => `No. ${pad(n)} のリミックス`,

  stepRead: "注文を読んでいます",
  stepDraw: "描いています",
  stepInspect: "検品しています",
  willCheck: "検品する項目:",

  missed: "分布の外",
  drawn: "注文どおり描かれた",
  missOf: (m: number, n: number) => `${n} 項目中 ${m} 項目が外れ`,
  judge: "検品AI",
  you: "あなた",
  disagree: "検品AIの判定に異論があれば、その行をタップ。",
  publish: "図鑑に登録する",
  publishing: "登録しています…",
  stranger: "もっと変にする",
  edit: "注文を直す",
  offlineNote: "図鑑がオフラインのため、この絵は保存できません。",
  added: (n: number) => `標本 No. ${pad(n)} として登録しました`,
  again: "もう一度採集する",
  seeGuide: "図鑑を見る",

  guideTitle: "図鑑",
  empty: "まだ標本がありません。最初の一枚を捕まえてください。",
  offline: "図鑑はまだ接続されていません。",
  newer: "新しい",
  older: "古い",
  orderLabel: "注文",
  drawnBy: "描いたAI",
  inspectedBy: "検品したAI",
  disputed: "あなたが判定を覆した",
  remix: "リミックス",
  report: "通報",
  reported: "通報しました",
  reportConfirm: "この絵を不適切として通報しますか?",

  errors: {
    rejected: "この注文はここでは描けません。別の注文をどうぞ。",
    unclear: "注文がうまく読めませんでした。一枚の絵として書いてください。",
    busy: "AIが混み合っています。少し待ってからどうぞ。",
    slow_down: "注文が多すぎます。数分待ってください。",
    closed_today: "今日の分の絵はなくなりました。また明日どうぞ。",
    bad_order: "4〜200文字で書いてください。",
    no_gateway: "画像サービスに接続されていません。",
    no_credit: "画像サービスのクレジットが足りません。",
    forbidden: "このリクエストは受け付けられません。",
    refused: "画像サービスがこの注文を拒否しました。別の注文をどうぞ。",
    drawn: "外れた項目がないため、登録できません。",
    offline: "図鑑はオフラインです。",
    default: "うまくいきませんでした。もう一度どうぞ。",
  },

  aboutTitle: "Out of Distribution",
  aboutBody: [
    "生成AIは、何度も見たものを描くのが得意です。その経験の外にあるもの——4時37分の時計、縁までなみなみ注がれたグラス、指が6本の手——を頼むと、AIは黙って見慣れた方を描いてしまいます。",
    "ここでは、あなたが注文を書きます。ひとつの機械が描き、もうひとつの機械がその絵を注文と一行ずつ照らし合わせて検品します。描き損じていれば、その絵は失敗したモデル名と日付とともに、この図鑑の標本になります。",
    "検品するのも機械なので、間違えることがあります。あなたはその判定を覆すことができ、両方の判定が記録されます。",
    "モデルは進歩します。いつか正しく描かれるようになった標本は、分布の端が動いた日を記録することになります。",
  ],
  credits: "Makoto Amano, 2026",
};

export const dict = { en, ja } satisfies Record<Lang, typeof en>;
export type Dict = typeof en;

export function pad(n: number) {
  return String(n).padStart(4, "0");
}
