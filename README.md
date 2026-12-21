# viz_study

可視化の研究論文を 1 日 1 本選び、要約・図説・操作できるデモの記事にして公開する静的サイトである。

**公開ページとリンク**

<!-- readme-links:start -->
- サイト：[viz_study — 見せ方で、データは変わる](https://on6848.github.io/viz_study/)
<!-- readme-links:end -->

![トップページ：論文カードの一覧](og.png)

**公開サイト：https://on6848.github.io/viz_study/**

## 概要

- **課題**：可視化の研究論文は専門用語が多く、可視化の専門家でない人には、見せ方を変えると読み取れることが変わるという要点が文章だけでは伝わりにくい。
- **作ったもの**：論文 1 本ごとに、専門用語を使わない読み物と研究者向けの要約の 2 つの読み方を切り替えられる記事を作り、同じデータの見せ方を比べられる可視化デモを付けた。
- **工夫した点**：記事の作成を自動化した。`tools/daily.py` が候補から論文を 1 本選んで `claude -p` に記事を書かせ、必要な節・図説の埋め込み・暗号化の有無を検査し、合格したときだけ commit・push する。有料の論文の記事は AES-256-GCM で暗号化し、ブラウザの WebCrypto で復号する。
- **規模・成果**：公開中の記事は 8 本（`papers.json` の件数）、記事に埋め込んだ図説の SVG は 55 枚である。記事の自動作成は systemd のタイマーで毎日 1 回動く。

## 使った技術

```mermaid
flowchart LR
  subgraph pc["手元の PC"]
    timer["systemd のタイマー<br>毎日 1 回"] --> daily["daily.py<br>Python"]
    daily -- "論文を渡す" --> cc["Claude Code<br>claude -p"]
    cc -- "図説の生成" --> fig["scene.py・inline_figs.py<br>Python"]
    cc -- "有料の論文" --> lock["lock.py<br>AES-256-GCM で暗号化"]
  end
  subgraph gh["GitHub Pages"]
    site["記事の HTML・CSS"]
  end
  subgraph br["ブラウザ（JavaScript）"]
    demo["可視化デモ<br>SVG"]
    katex["数式<br>KaTeX"]
    dec["パスワードで復号<br>Web Crypto API"]
  end
  daily -- "検査に合格したら push" --> site
  site --> demo & katex & dec
```

| 技術 | 使い道 |
|---|---|
| HTML・CSS・JavaScript | 静的サイト、読み方とテーマの切り替え、SVG で描く可視化デモ（ライブラリなし） |
| KaTeX | 記事の中の数式の表示 |
| Python | 記事の自動作成と検査（`daily.py`）、図説の生成と埋め込み、暗号化（`cryptography` の AES-256-GCM と PBKDF2） |
| Claude Code（`claude -p`） | 論文を読み、要約・図説の配置・デモを作る |
| systemd のタイマー | 記事の自動作成を毎日 1 回起動する |
| GitHub Pages | サイトの公開 |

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
