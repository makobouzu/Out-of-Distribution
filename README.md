# Out of Distribution

公開URL:https://out-of-distribution-jp.vercel.app

**AIが描けないものの図鑑。** 鑑賞者が「弱点カード」をヒントに絵を注文し、画像生成AIが描き、別のAI(検品AI)が注文と絵を一項目ずつ照合します。描き損じた絵は、失敗したモデル名と日付つきで図鑑の「標本」になります。

- 弱点カード(12枚):ぴったりの数/時計の針/なみなみ/〜がない/立場の逆転/左手/正確な文字/並び順/ずれた物理/ありえない日付/大きさの逆転/半端な割合
- 部分的な外れ:注文を1〜4個の検品項目に分解し、何項目外れたかを表示
- 検品AIも機械なので間違える → 鑑賞者は判定を覆せる。両方の判定を記録
- リミックス:図鑑の標本の注文を元に、書き換えて再挑戦
- 標本には描いたモデル・検品したモデル・日付を記録(将来、描けるようになった日を記録する前提)

makobouzu (Makoto Amano), 2026

## 構成

- Next.js 16 (App Router) / React 19 / TypeScript。追加の依存パッケージは sharp(画像の再エンコード)のみ
- 画像生成・検品:Vercel AI Gateway(サーバー側のみ)
  - 描画 `IMAGE_MODEL`(既定 `bfl/flux-3-image-klein`、768×768 JPEG、1枚約 $0.008)
  - 注文の読解・安全確認・検品 `JUDGE_MODEL`(既定 `google/gemini-3-flash`、1回あたり約 $0.002)
- 図鑑の保存:Firebase Firestore(REST + サービスアカウント。SDK不使用)
  - `specimens/{id}` 標本(未登録の下書きは `expireAt` 付き)、`images/{id}` 画像、`counters/*` 通し番号と日次カウンタ
- API:`POST /api/hunt`(NDJSONで段階的に返す)、`POST /api/publish`、`GET /api/specimens`、`GET/POST /api/admin`、`GET /api/img/[id]`
- 画面:英語が基本、日本語切替。スマホで1画面に収まる(スクロールなし)

Firebase 未設定でも、注文→描画→検品までは動きます(図鑑への登録と閲覧のみ無効)。

## セキュリティ

- APIキー・秘密鍵はすべてサーバー側の環境変数。ブラウザに出るものはありません
- 他サイトからのAPI利用をOriginチェックで拒否、IPごとの簡易レート制限、日次の上限(`DAILY_LIMIT`)
- 注文はまずAIで安全確認(性的・暴力・ヘイト・実在人物・既存キャラクター等は拒否)、生成画像も検品時に再確認してから表示
- 登録は、その絵を作ったブラウザだけが持つ一時トークンでのみ可能。外れが1項目以上ないと登録不可
- 管理画面 `/admin`:公開済みの標本を一覧し、図鑑から非表示/再表示できる(削除はしない)。`ADMIN_PASSWORD` を設定したときだけ有効。パスワードはヘッダーで送り定数時間比較、同一IPの失敗は1時間10回まで。非表示にした画像は公開URLからも404(CDNキャッシュは最大1時間)
- CSP / nosniff / Referrer-Policy / Permissions-Policy などのヘッダー

## TODO(手動で必要な設定)

1. **AI Gateway の予算上限**:Vercel ダッシュボード → AI Gateway で月額の上限(Budget)を設定してください。無料クレジットのみで使う場合は支払い方法を登録しなければ超過しません
2. **Firebase**(図鑑を有効にする場合)
   1. Firebase コンソールでプロジェクトを作成し、Firestore を「本番モード」で作成(ルールは全拒否のままでOK。サーバーだけがサービスアカウントで読み書きします)
   2. プロジェクトの設定 → サービスアカウント → 新しい秘密鍵を生成
   3. Vercel のプロジェクト設定 → Environment Variables に `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` を登録(または、ダウンロードしたJSONの中身をまるごと `FIREBASE_SERVICE_ACCOUNT` に登録)(鍵はチャットや Git に貼らないでください)→ 再デプロイ
   4. (不要になりました)未登録の下書きは、アプリが新しい絵を描くたびに期限切れのものを少しずつ削除します。Firestore の TTL ポリシーは課金(Blaze)が必要なので使っていません
3. **管理画面**:Vercel の Environment Variables に `ADMIN_PASSWORD`(推測されにくい文字列。パスワード管理アプリで生成すると安全)を Sensitive で登録 → 再デプロイ → `https://out-of-distribution-jp.vercel.app/admin` で入力(パスワードはチャットや Git に貼らないでください)
4. **レート制限の強化(任意)**:展示で公開する前に Vercel Firewall で `/api/hunt` にレート制限ルール(例:IPごとに10分で10回)を追加すると確実です
5. **埋め込み(任意)**:作家サイトの iframe で見せる場合は `EMBED_ALLOWED_ORIGINS=https://www.mako-bouzu.com`
6. `yarn.lock` をコミット(ローカルで `yarn install` 後)
7. スマホ実機で一通り確認

## 開発

```bash
yarn install
cp .env.example .env.local   # AI_GATEWAY_API_KEY か `vercel env pull` の OIDC トークン
yarn dev
```

`main` にプッシュすると Vercel が自動でビルド・公開します。
