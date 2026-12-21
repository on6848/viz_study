#!/usr/bin/env python3
"""アイコンを自由に配置する図（シーン図）を、JSON の指定から作る。

流れ・比較・概念の型に収まらない「仕組みそのもの」を絵で見せる図に使う
（例：AI が画像と文章のどちらを見て判定するか、どこで誤りが入るか）。
アイコンと様式は MCP「metro-figure」と同じもの（~/slide-templates/metro）。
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
    {"type": "mark",  "kind": "ok" | "ng", "x": 900, "y": 300, "size": 56}
  ]
}
- icon：circle で白い丸の中に置く。highlight で淡い色の丸。label・sub は下に出す。
- box：グループを囲む枠。label は枠の左上に出す。
- arrow：任意の向き。points で折れ線にできる。label は最も長い区間の中ほど（上側）に出す。
- bubble：吹き出し。tail の点に向けて三角を付ける。
- mark：正しい（ok＝check）／誤り（ng＝test_fail）の印。
"""
import json, math, sys
from html import escape
from pathlib import Path

METRO = Path.home() / "slide-templates/metro"
sys.path.insert(0, str(METRO))
import metro_mcp as M  # noqa: E402
from metro_icons import icon as draw_icon  # noqa: E402

INK, SUB, YLL, GRAY = M.INK, M.SUB, M.YLL, "#dcdcdc"
SW = 'stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"'


def lines(v):
    return v if isinstance(v, list) else [v]


def t_icon(it):
    x, y, s = it["x"], it["y"], it.get("size", 100)
    out = ""
    if it.get("circle", True):
        r = s * 0.62
        out += f'<circle cx="{x}" cy="{y}" r="{r:.1f}" fill="{YLL if it.get("highlight") else "#fff"}" stroke="{INK}" {SW}/>'
    out += draw_icon(it["icon"], x, y, s * (0.62 if it.get("circle", True) else 1))
    ty = y + s * (0.62 if it.get("circle", True) else 0.5) + 34
    if it.get("label"):
        out += M.text(x, ty, lines(it["label"]), 26)
        ty += 34 * len(lines(it["label"]))
    if it.get("sub"):
        out += M.text(x, ty, lines(it["sub"]), 20, fill=SUB, weight=500)
    return out


def t_box(it):
    dash = ' stroke-dasharray="10 8"' if it.get("dashed") else ""
    out = (f'<rect x="{it["x"]}" y="{it["y"]}" width="{it["w"]}" height="{it["h"]}" rx="10" '
           f'fill="{YLL if it.get("highlight") else "#fff"}" stroke="{INK}" {SW}{dash}/>')
    if it.get("label"):
        out += M.text(it["x"] + 20, it["y"] + 38, lines(it["label"]), 24, anchor="start")
    return out


def t_arrow(it):
    pts = it.get("points") or [it["from"], it["to"]]
    (x1, y1), (x2, y2) = pts[-2], pts[-1]
    a = math.atan2(y2 - y1, x2 - x1)
    ex, ey = x2 - 14 * math.cos(a), y2 - 14 * math.sin(a)
    dash = ' stroke-dasharray="10 8"' if it.get("dashed") else ""
    p1 = (x2 - 20 * math.cos(a) + 10 * math.sin(a), y2 - 20 * math.sin(a) - 10 * math.cos(a))
    p2 = (x2 - 20 * math.cos(a) - 10 * math.sin(a), y2 - 20 * math.sin(a) + 10 * math.cos(a))
    d = "M" + " L".join(f"{x} {y}" for x, y in pts[:-1]) + f" L{ex:.1f} {ey:.1f}"
    out = (f'<path d="{d}" fill="none" stroke="{INK}" {SW}{dash}/>'
           f'<path d="M{x2} {y2} L{p1[0]:.1f} {p1[1]:.1f} L{p2[0]:.1f} {p2[1]:.1f} Z" fill="{INK}"/>')
    if it.get("label"):  # 最も長い区間の中ほどに置く
        seg = max(zip(pts, pts[1:]), key=lambda q: math.dist(q[0], q[1]))
        mx, my = (seg[0][0] + seg[1][0]) / 2, (seg[0][1] + seg[1][1]) / 2
        lab = lines(it["label"])
        w = max(M.tw(l, 20) for l in lab) + 24
        h = 30 * len(lab) + 8
        out += (f'<rect x="{mx - w / 2:.0f}" y="{my - h - 6:.0f}" width="{w:.0f}" height="{h}" rx="{h / 2 if len(lab) == 1 else 10}" '
                f'fill="#fff" stroke="{INK}" stroke-width="1.6"/>'
                + M.text(mx, my - h + 20, lab, 20, weight=500))
    return out


def t_bubble(it):
    lab = lines(it["text"])
    x, y, w = it["x"], it["y"], it.get("w") or max(M.tw(l, 22) for l in lab) + 40
    h = 34 * len(lab) + 26
    out = ""
    if it.get("tail"):
        tx, ty = it["tail"]
        cx, cy = x + w / 2, y + h / 2
        a = math.atan2(ty - cy, tx - cx)
        b1 = (cx + 18 * math.sin(a), cy - 18 * math.cos(a))
        b2 = (cx - 18 * math.sin(a), cy + 18 * math.cos(a))
        out += f'<path d="M{b1[0]:.1f} {b1[1]:.1f} L{tx} {ty} L{b2[0]:.1f} {b2[1]:.1f} Z" fill="#fff" stroke="{INK}" {SW}/>'
    out += f'<rect x="{x}" y="{y}" width="{w:.0f}" height="{h}" rx="16" fill="#fff" stroke="{INK}" {SW}/>'
    out += M.text(x + w / 2, y + 40, lab, 22, weight=500)
    return out


def t_text(it):
    return M.text(it["x"], it["y"], lines(it["text"]), it.get("size", 24),
                  fill=SUB if it.get("muted") else INK, weight=it.get("weight", 700), anchor=it.get("anchor", "middle"))


def t_mark(it):
    return draw_icon("check" if it["kind"] == "ok" else "test_fail", it["x"], it["y"], it.get("size", 56))


DRAW = {"icon": t_icon, "box": t_box, "arrow": t_arrow, "bubble": t_bubble, "text": t_text, "mark": t_mark}


def build(spec):
    order = {"box": 0, "arrow": 1, "bubble": 2, "icon": 3, "mark": 4, "text": 5}  # 枠 → 線 → 上に乗る物
    body = "".join(DRAW[it["type"]](it) for it in sorted(spec["items"], key=lambda i: order[i["type"]]))
    w, h = spec["w"], spec["h"]
    return f'<svg viewBox="0 0 {w} {h}" role="img"><defs></defs><rect width="{w}" height="{h}" fill="#fff"/>{body}</svg>'


def main(path):
    p = Path(path)
    spec = json.loads(p.read_text(encoding="utf-8"))
    r = M.save(build(spec), str(p.with_suffix("")), False)
    print(r["svg"], r["png"])


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    for a in sys.argv[1:]:
        main(a)
