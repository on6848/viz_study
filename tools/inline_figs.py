#!/usr/bin/env python3
"""図説の SVG（MCP「metro-figure」の出力）をサイトの配色に直し、ページに直接埋め込む。

ページには <img class="fig" src="fig-xxx.svg" alt="..."> と書いておく。実行すると、
その位置に配色を CSS 変数に置き換えた <svg data-fig="fig-xxx.svg"> が入る（再実行で入れ直す）。
埋め込むので、ダークテーマに追従し、鍵付きページでも図のファイルが外に出ない。

使い方: python3 tools/inline_figs.py papers/<slug>/index.html
"""
import html, re, sys
from pathlib import Path

ICON_STROKE = "1.5"  # アイコンの線の太さ（元は 2.4。2026-12-20 に細くした）
TINT = "color-mix(in srgb, var(--series-1) 14%, var(--surface-1))"
COLORS = [  # metro-figure の色 → サイトの CSS 変数
    ('stroke="#161616"', 'stroke="var(--text-secondary)"'),
    ('fill="#161616"', 'fill="var(--text-primary)"'),
    ('fill="#5d5d5d"', 'fill="var(--text-secondary)"'),
    ('fill="#fff6cc"', f'fill="{TINT}"'),          # 強調した箱・丸
    ('fill="#efeeea"', 'fill="var(--surface-page)"'),  # 比較の図の見出しの地
    ('fill="#fff"', 'fill="var(--surface-1)"'),
    ('fill="#ffd23f"', 'fill="var(--series-1)"'),  # アイコンの差し色
]


def restyle(svg: str) -> str:
    svg = re.sub(r"<\?xml[^>]*>", "", svg)
    svg = re.sub(r"<defs>.*?</defs>", "", svg, flags=re.S)          # 網点の模様
    svg = re.sub(r'<g[^>]*fill="url\(#hti?\)"[^>]*>.*?</g>', "", svg, flags=re.S)  # 網点の影（箱とアイコン）
    svg = re.sub(r"<[^>]*(fill|stroke)=\"url\(#hti?\)\"[^>]*/>", "", svg)
    svg = re.sub(r'\s(fill|stroke)="url\(#hti?\)"', "", svg)
    svg = re.sub(r'font-family="[^"]*"', 'font-family="inherit"', svg)
    # 比較の図の強調列の見出し：黄の地 → 淡い青の地（文字を読めるように）
    svg = re.sub(r'(<path d="M[\d.]+ [\d.]+ V[\d.]+ a[^"]*"\s)fill="#ffd23f"', rf'\1fill="{TINT}"', svg)
    # アイコンの線だけを細くする（アイコンの線は vector-effect を持ち、箱や矢印の線は持たない）
    svg = re.sub(r'stroke-width="[\d.]+"([^>]*vector-effect="non-scaling-stroke")', rf'stroke-width="{ICON_STROKE}"\1', svg)
    for a, b in COLORS:
        svg = svg.replace(a, b)
    return svg.strip()


def main(page: Path):
    s = page.read_text(encoding="utf-8")

    def rep(m):
        src = m.group("src")
        alt = html.unescape(m.group("alt") or "")
        svg = restyle((page.parent / src).read_text(encoding="utf-8"))
        return svg.replace("<svg ", f'<svg data-fig="{src}" aria-label="{html.escape(alt)}" ', 1)

    img = r'<img class="fig" src="(?P<src>[^"]+)" alt="(?P<alt>[^"]*)">'
    done = r'<svg data-fig="(?P<src>[^"]+)" aria-label="(?P<alt>[^"]*)".*?</svg>'
    s = re.sub(img, rep, s)
    s = re.sub(done, rep, s, flags=re.S)
    assert "#ffd23f" not in s and "url(#ht" not in s, "metro-figure の色が残っている"
    page.write_text(s, encoding="utf-8")
    print("inlined", len(re.findall(r"<svg data-fig=", s)), "figures into", page)


if __name__ == "__main__":
    for a in sys.argv[1:] or sys.exit(__doc__):
        main(Path(a))
