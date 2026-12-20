import type { Lang } from "./types";

export const SITE_TITLE = "Out of Distribution";
export const SITE_DESCRIPTION =
  "Generative AI draws almost anything you ask for, but not everything. Catch its mistakes and build a field guide of what it can and still cannot draw.";

const en = {
  lang: "日本語",
  about: "About",
  close: "Close",
  back: "Back",
  subtitle: "A field guide to what AI cannot draw",
  lead: "Image generators can now draw almost anything they are asked for. Yet some things they still cannot draw. Go out and catch their mistakes.",
  collected: (n: number) => (n === 1 ? "1 specimen collected" : `${n} specimens collected`),
  hunt: "Go hunting",
  huntShort: "Hunt",
  guide: "Field guide",

  deckTitle: "Pick a weakness",
  deckNote: "Things image generators are said to get wrong. Not a sure catch: the example may still come out right.",
  useCard: "Use this card",
  free: "Write freely",
  prev: "Previous card",
  next: "Next card",

  orderTitle: "Your order",
  orderNote: "Write your own order. The grey text is only an example. The rarer the picture, the likelier the miss.",
  orderPlaceholder: "Describe a picture in one sentence…",
  submit: "Order it",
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
  publish: "Add to guide",
  publishing: "Adding…",
  stranger: "Make it stranger",
  edit: "Edit order",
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
  addLine: "+ Add something it got wrong",
  addPlaceholder: "e.g. The mouse has no tail.",
  addOk: "Add",
  addedBy: "added by a visitor · tap to remove",
  addedByShown: "added by a visitor",
  remix: "Remix",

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
    "Image generation models can now render what a text prompt describes with remarkable accuracy. Yet some things remain beyond them: a clock showing 4:37, a glass filled to the brim, a hand with six fingers. Given a prompt that lies outside the distribution of their training data, they tend to output the typical image at the centre of that distribution rather than what was asked.",
    "This work is a field guide for collecting those failures. The viewer writes an order, an image generation model draws it, and a separate vision-language model inspects the picture against each condition of the order. Pictures that fail a condition are registered as specimens, together with the model name and the date. Since the inspecting model can also be wrong, the viewer may overrule its verdict or add errors it overlooked.",
    "The accumulated specimens are an attempt to describe, empirically, what generative AI is good at and what it is not. When models are updated and a former specimen comes to be drawn correctly, the record will show that the boundary of the distribution has moved.",
  ],
  credits: "Makoto Amano, 2026",
};

const ja: typeof en = {
  lang: "English",
  about: "作品について",
  close: "閉じる",
  back: "戻る",
  subtitle: "AIが描けないものの図鑑",
  lead: "画像生成AIは、言われたものをうまく描けるようになった。それでも、いまだに描けないものがある。その描き損じを捕まえに行こう。",
  collected: (n: number) => `採集された標本 ${n} 点`,
  hunt: "採集に行く",
  huntShort: "採集",
  guide: "図鑑を見る",

  deckTitle: "弱点を選ぶ",
  deckNote: "画像生成AIが苦手とされていることを集めました。\n例の通りに書いても、必ず外れるとは限りません。",
  useCard: "このカードを使う",
  free: "自由に書く",
  prev: "前のカード",
  next: "次のカード",

  orderTitle: "注文",
  orderNote: "注文は自分で書いてください(薄い文字は例です)。珍しい絵ほど、描き損じやすくなります。",
  orderPlaceholder: "描いてほしい絵を一文で…",
  submit: "この絵を注文する",
  remixing: (n: number) => `No. ${pad(n)} のリミックス`,

  stepRead: "注文を読んでいます",
  stepDraw: "描いています",
  stepInspect: "検品しています",
  willCheck: "検品する項目:",

  missed: "描き損じ",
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
  addLine: "+ 外れている点を自分で足す",
  addPlaceholder: "例:ネズミにしっぽがない。",
  addOk: "追加",
  addedBy: "あなたが追加 · タップで削除",
  addedByShown: "見た人が追加",
  remix: "リミックス",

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
    "画像生成AIは、テキストで指示された内容を高い精度で描画できるようになった。しかし、いまだに描けないものも存在する。4時37分を指す時計、縁まで満たされたグラス、6本指の手。学習データの分布から外れた(Out of Distribution)指示に対して、モデルは指示内容よりも、分布の中心にある典型的な像を優先して出力する傾向がある。",
    "本作品は、その描き損じを採集するための図鑑である。鑑賞者が注文を書き、画像生成モデルが描画し、別の視覚言語モデルが注文の各条件と画像を照合して検品する。条件を満たさなかった画像は、モデル名と日付とともに標本として登録される。検品を担うモデルもまた誤りうるため、鑑賞者はその判定を覆し、見落とされた誤りを追記することができる。",
    "標本の蓄積は、生成AIが何を得意とし、何を苦手としているのかを経験的に記述する試みである。モデルが更新され、かつての標本が正しく描かれるようになったとき、その記録は分布の境界が移動したことを示すことになる。",
  ],
  credits: "Makoto Amano, 2026",
};

export const dict = { en, ja } satisfies Record<Lang, typeof en>;
export type Dict = typeof en;

export function pad(n: number) {
  return String(n).padStart(4, "0");
}
