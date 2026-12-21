# viz_study

viz_study は、可視化の研究論文を 1 日 1 本読み、要約と図説と操作できるデモで紹介する静的サイトである。読み手は可視化の専門家でない人を想定し、同じデータでも見せ方を変えると読み取れることが変わる点を、デモで比べられる形にしている。

![トップページ：論文カードの一覧](og.png)

**公開サイト：https://on6848.github.io/viz_study/**

## 記事のページ

各記事は、左に本文、右にサイドバー（サイトの説明・目次・最近の記事）を置く 2 カラムで表示される。右上の切り替えで、読み方を 2 種類から選べる。

- **はじめての人**（既定）：専門用語を使わない読み物。章ごとにアイコンの図説（シーン図）を置く。
- **研究者**：一言でいうと・解きたかった問題・提案手法の核心・結果・限界・所感の節。

可視化デモは両方の読み方に共通である。

![記事のページ：StreetWeave の記事。右上が読み方の切り替え、右がサイドバー](docs/article.png)

## ファイル構成

```mermaid
flowchart LR
  PJ[papers.json<br>論文の一覧] --> SITE[assets/js/site.js]
  SITE --> TOP[index.html<br>カードの一覧]
  SITE --> PAGE[papers/&lt;slug&gt;/index.html<br>記事]
  PAGE --- DEMO[demo.js<br>可視化デモ]
  PAGE --- PREV[preview.svg<br>カードのサムネイル]
  JSON[fig-scene-*.json<br>シーン図の配置] -->|tools/scene.py| SVG[fig-*.svg]
  SVG -->|tools/inline_figs.py<br>配色を CSS 変数に直して埋め込む| PAGE
  CSS[assets/css/style.css<br>色・レイアウト] --> TOP
  CSS --> PAGE
```

```
index.html               トップページ（papers.json を読んでカードを描画）
papers.json              論文のメタデータの一覧（slug・タイトル・著者・リンク・タグ・locked）
assets/css/style.css     共通の色とレイアウト（ライト・ダーク両対応）
assets/js/site.js        テーマと読み方の切り替え、カードとサイドバーの描画
papers/_template/        新しい記事のひな形（一覧には出ない）
papers/YYYY-MM-DD-slug/  記事（index.html・demo.js・preview.svg・図説の SVG と JSON）
tools/scene.py           シーン図を JSON の配置から SVG にする
tools/inline_figs.py     図説の SVG をサイトの配色に直してページに埋め込む
tools/lock.py            有料の論文のページを暗号化する
tools/daily.py           1 日 1 本の記事の自動作成と検査
CLAUDE.md                記事の作り方の手順（Claude 向け）
```

## 記事ができるまで

`tools/daily.py` が毎日 1 回起動し、候補の論文から 1 本を選んで記事にする。記事が下の検査に通ったときだけ commit・push する。

```mermaid
flowchart TD
  A[候補の論文を 1 本選ぶ<br>まだ記事にしていないものを新しい順に] --> B[claude -p が CLAUDE.md の手順で<br>要約・図説・デモを作る]
  B --> C{無料の論文か}
  C -->|無料| D[papers/&lt;slug&gt;/ に平文で置く]
  C -->|有料| E[private/&lt;slug&gt;/ に平文を置き<br>tools/lock.py で暗号化して papers/ へ]
  D --> F{検査}
  E --> F
  F -->|合格| G[commit・push<br>GitHub Pages に反映]
  F -->|不合格| H[変更を捨て、翌日に別の候補]
```

検査の項目は以下のとおりである。

1. `papers.json` にエントリがあり、`index.html` と `preview.svg` がある。
2. 2 つの読み方（`data-for="beginner"` と `data-for="expert"`）とまとめの節がある。
3. 図説が `tools/inline_figs.py` で埋め込まれ、PNG が残っていない。
4. 有料の論文は暗号化されている。

## 無料の論文と有料の論文

- 無料の論文（arXiv・OSF・オープンアクセス）：記事をそのまま公開する。
- 有料の論文：ページ全体を AES-256-GCM で暗号化し、パスワードの入力画面だけを公開する。一覧のカードに 🔒 が付く。平文とパスワードは git に入れない。

## 権利について

- 要約・解説・図説・デモのコードはすべて独自に作成している。原論文の本文と図表は転載しない。
- デモのデータは、原則として説明用の合成データである。合成データを使うページには、その旨を明記している。
- 各ページに原論文（arXiv など）へのリンクを置き、出典を示している。

## ローカルで見る

ビルドは不要である。`papers.json` を `fetch` で読むため、`file://` では動かない。リポジトリの直下で簡易サーバーを立てて開く。

```bash
python3 -m http.server 8000
# http://localhost:8000 を開く
```

## 公開

GitHub Pages の公開元は `main` ブランチの `/ (root)` である。`main` に push すると https://on6848.github.io/viz_study/ に反映される。
