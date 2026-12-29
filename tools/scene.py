#!/usr/bin/env python3
"""アイコンを自由に配置する図（シーン図）を、JSON の指定から作る。

流れ・比較・概念の型に収まらない「仕組みそのもの」を絵で見せる図に使う
（例：AI が画像と文章のどちらを見て判定するか、どこで誤りが入るか）。
描画は MCP「metro-figure」の figure_scene（~/slide-templates/metro/metro_mcp.py）が行う。このスクリプトは JSON を渡すだけ。
出力の SVG は他の図と同じく tools/inline_figs.py でサイトの配色に直して埋め込む。

使い方: python3 tools/scene.py papers/<slug>/fig-xxx.json   → fig-xxx.svg と確認用の fig-xxx.png

JSON の形（座標は px、原点は左上）:
{
  "w": 1200, "h": 520,
  "items": [
    {"type": "icon",  "icon": "robot", "x": 200, "y": 200, "size": 110,
     "circle": true, "highlight": false, "label": "判定役の AI", "sub": "画像を見て採点"},
    {"type": "box",   "x": 40, "y": 40, "w": 300, "h": 200, "label": "見出し（左上）", "highlight": false, "dashed": false},
    {"type": "arrow", "from": [300, 200], "to": [600, 200], "label": "渡す", "dashed": false},
    {"type": "arrow", "points": [[100, 300], [100, 400], [600, 400]], "label": "折れ線も可"},
    {"type": "bubble","x": 620, "y": 60, "w": 280, "text": ["答えは 4 個", "円柱の右に立方体"], "tail": [560, 180]},
    {"type": "text",  "x": 600, "y": 480, "text": ["1 行目", "2 行目"], "size": 26, "weight": 700, "anchor": "middle", "muted": false},
    {"type": "line",  "points": [[40, 90], [60, 70], [80, 95]], "color": "series-1", "width": 3},
    {"type": "mark",  "kind": "ok" | "ng", "x": 900, "y": 300, "size": 56}
  ]
}
- icon：circle で白い丸の中に置く。highlight で淡い色の丸。label・sub は下に出す。
- box：グループを囲む枠。label は枠の左上に出す。
- arrow：任意の向き。points で折れ線にできる。label は最も長い区間の中ほど（上側）に出す。
- bubble：吹き出し。tail の点に向けて三角を付ける。
- line：矢じりのない折れ線（グラフの線を描く）。color はサイトの CSS 変数の名前（series-1、text-muted など）。
- mark：正しい（ok＝check）／誤り（ng＝test_fail）の印。
"""
import json, sys
from pathlib import Path

sys.path.insert(0, str(Path.home() / "slide-templates/metro"))
import metro_mcp as M  # noqa: E402


FALLBACK = {"series-1": "rgb(42,120,214)", "series-2": "rgb(235,104,52)", "series-3": "rgb(27,175,122)",
            "series-7": "rgb(74,58,167)", "text-muted": "rgb(137,135,129)"}  # 確認用 PNG は CSS 変数を読めない


def _line(it):
    c = it.get("color", "text-muted")
    d = "M" + " L".join(f"{x} {y}" for x, y in it["points"])
    return (f'<path d="{d}" fill="none" stroke="var(--{c}, {FALLBACK[c]})" stroke-width="{it.get("width", 3)}" '
            'stroke-linecap="round" stroke-linejoin="round"/>')


M.SCENE_DRAW["line"] = _line
M.SCENE_TYPES = ("box", "line") + tuple(t for t in M.SCENE_TYPES if t != "box")


def main(path):
    p = Path(path)
    spec = json.loads(p.read_text(encoding="utf-8"))
    r = M.figure_scene(spec["w"], spec["h"], spec["items"], str(p.with_suffix("")))
    print(r["svg"], r["png"])


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    for a in sys.argv[1:]:
        main(a)
