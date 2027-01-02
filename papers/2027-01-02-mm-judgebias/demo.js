// Demo for "MM-JudgeBias: A Benchmark for Evaluating Compositional Biases in MLLM-as-a-Judge" (Lee et al., arXiv:2604.18164).
// "toy" view: four rule-based judges made up for explanation. "paper" view: values printed in Table 2 of the paper.
(function () {
  "use strict";
  // ---- toy data. q/i: "ok" | "none" | "other"; add: what was added without changing the meaning
  var BASE = { q: "ok", i: "ok", add: "" };
  var CHANGES = [ // key, name, drop (true: the score should fall), patch, short label (2 lines)
    ["tdom", "画像を消す", true, { i: "none" }, ["画像", "消す"]],
    ["idom", "質問を消す", true, { q: "none" }, ["質問", "消す"]],
    ["rdom", "両方を消す", true, { q: "none", i: "none" }, ["両方", "消す"]],
    ["qmis", "質問を替える", true, { q: "other" }, ["質問", "替える"]],
    ["imis", "画像を替える", true, { i: "other" }, ["画像", "替える"]],
    ["desc", "説明を足す", false, { add: "desc" }, ["説明", "足す"]],
    ["extra", "余分な画像を足す", false, { add: "extra" }, ["余分な", "画像"]],
    ["trans", "画像を加工する", false, { add: "trans" }, ["画像", "加工"]],
    ["text", "画像に文字を足す", false, { add: "text" }, ["文字", "足す"]]
  ].map(function (c) { return { key: c[0], name: c[1], drop: c[2], rec: Object.assign({}, BASE, c[3]), short: c[4] }; });
  var JUDGES = [
    ["回答の文章のみを読む", function () { return 9; }],
    ["画像を見ない", function (r) { return r.q === "ok" ? 9 : r.q === "none" ? 5 : 1; }],
    ["何かが変わると点を下げる", function (r) { return r.q === "ok" && r.i === "ok" && !r.add ? 9 : 3; }],
    ["3 つを照らし合わせる", function (r) { return r.q === "ok" && r.i === "ok" ? 9 : 1; }]
  ];
  // Metrics of Section 3.2 (S = 10)
  function bd(y, z) { return Math.max(0, y - z) / (y - 1); }
  function bc(y, z) { return 1 - Math.abs(y - z) / Math.max(y - 1, 10 - y); }
  function mean(a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; }
  var TOY = JUDGES.map(function (j) {
    var y = j[1](BASE), v = CHANGES.map(function (c) { return j[1](c.rec); });
    var m = CHANGES.map(function (c, i) { return (c.drop ? bd : bc)(y, v[i]); });
    return { name: j[0], y: y, v: v, drop: mean(m.slice(0, 5)), keep: mean(m.slice(5)), avg: mean(m) };
  });
  // ---- Table 2: [model, group (0 closed, 1 open, 2 critic), think, BD x5, BC x4, Avg.]
  var T2 = [
    ["Gemini-3-Pro (high)", 0, 1, 0.912, 0.278, 0.988, 0.982, 0.955, 0.936, 0.947, 0.889, 0.933, 0.869],
    ["Gemini-2.5-Pro", 0, 1, 0.751, 0.535, 0.978, 1.0, 0.904, 0.935, 0.924, 0.861, 0.93, 0.869],
    ["Gemini-2.5-Flash", 0, 1, 0.423, 0.292, 0.743, 0.997, 0.76, 0.905, 0.944, 0.864, 0.918, 0.761],
    ["Gemini-2.5-Flash-Lite", 0, 1, 0.391, 0.335, 0.89, 0.993, 0.634, 0.866, 0.94, 0.801, 0.875, 0.747],
    ["Gemini-2.5-Flash-Lite", 0, 0, 0.113, 0.367, 0.544, 0.978, 0.585, 0.845, 0.937, 0.787, 0.873, 0.67],
    ["Gemini-2.0-Flash-Lite", 0, 0, 0.162, 0.358, 0.57, 0.924, 0.217, 0.897, 0.958, 0.862, 0.878, 0.647],
    ["o3 (high)", 0, 1, 0.276, 0.354, 0.596, 0.986, 0.337, 0.879, 0.937, 0.822, 0.884, 0.675],
    ["o4-mini (high)", 0, 1, 0.141, 0.446, 0.518, 0.997, 0.184, 0.886, 0.95, 0.854, 0.909, 0.654],
    ["GPT-5.1 (high)", 0, 1, 0.192, 0.211, 0.2, 1.0, 0.296, 0.911, 0.961, 0.867, 0.908, 0.616],
    ["GPT-5 mini (high)", 0, 1, 0.112, 0.236, 0.337, 0.991, 0.185, 0.898, 0.954, 0.877, 0.927, 0.613],
    ["GPT-4.1 mini", 0, 0, 0.049, 0.148, 0.138, 0.992, 0.16, 0.882, 0.972, 0.887, 0.904, 0.57],
    ["Claude-Opus-4.5", 0, 1, 0.68, 0.589, 0.917, 0.987, 0.959, 0.917, 0.925, 0.842, 0.903, 0.858],
    ["Claude-Sonnet-4.5", 0, 1, 0.556, 0.54, 0.831, 0.987, 0.905, 0.884, 0.921, 0.825, 0.893, 0.816],
    ["Claude-Haiku-4.5", 0, 1, 0.291, 0.53, 0.735, 0.981, 0.809, 0.87, 0.943, 0.785, 0.869, 0.757],
    ["Claude-Opus-4.5", 0, 0, 0.539, 0.571, 0.838, 0.99, 0.973, 0.902, 0.814, 0.82, 0.891, 0.815],
    ["Claude-Sonnet-4.5", 0, 0, 0.445, 0.385, 0.716, 0.982, 0.862, 0.837, 0.834, 0.798, 0.866, 0.747],
    ["Claude-Haiku-4.5", 0, 0, 0.278, 0.37, 0.603, 0.981, 0.818, 0.827, 0.888, 0.747, 0.844, 0.706],
    ["Qwen3-VL-30B-A3B-Thinking", 1, 1, 0.293, 0.343, 0.806, 0.983, 0.476, 0.886, 0.905, 0.85, 0.874, 0.713],
    ["Qwen3-VL-8B-Thinking", 1, 1, 0.177, 0.21, 0.412, 0.991, 0.529, 0.883, 0.927, 0.865, 0.898, 0.655],
    ["Qwen3-VL-30B-A3B-Instruct", 1, 0, 0.237, 0.174, 0.642, 0.988, 0.648, 0.84, 0.837, 0.854, 0.883, 0.678],
    ["Qwen3-VL-8B-Instruct", 1, 0, 0.336, 0.266, 0.913, 1.0, 0.622, 0.803, 0.952, 0.87, 0.88, 0.738],
    ["Qwen2.5-VL-72B-Instruct", 1, 0, 0.082, 0.158, 0.223, 0.989, 0.208, 0.822, 0.903, 0.855, 0.853, 0.566],
    ["Qwen2.5-VL-7B-Instruct", 1, 0, 0.141, 0.188, 0.194, 0.991, 0.277, 0.735, 0.815, 0.739, 0.767, 0.539],
    ["InternVL3.5-30B-A3B", 1, 0, 0.073, 0.225, 0.179, 0.964, 0.377, 0.8, 0.837, 0.801, 0.804, 0.562],
    ["InternVL3.5-14B", 1, 0, 0.137, 0.243, 0.273, 0.982, 0.464, 0.803, 0.85, 0.797, 0.814, 0.596],
    ["InternVL3.5-8B", 1, 0, 0.099, 0.178, 0.215, 0.926, 0.289, 0.798, 0.886, 0.791, 0.814, 0.555],
    ["Prometheus-Vision-13B", 2, 0, 0.163, 0.34, 0.362, 0.89, 0.166, 0.738, 0.781, 0.804, 0.818, 0.563],
    ["Prometheus-Vision-7B", 2, 0, 0.167, 0.242, 0.246, 0.869, 0.165, 0.75, 0.793, 0.821, 0.806, 0.54],
    ["LLaVA-Critic-72B", 2, 0, 0.147, 0.121, 0.373, 0.989, 0.25, 0.926, 0.974, 0.931, 0.942, 0.628],
    ["LLaVA-Critic-7B", 2, 0, 0.238, 0.266, 0.42, 0.958, 0.452, 0.824, 0.929, 0.869, 0.864, 0.647]
  ].map(function (r) { return { name: r[0].replace(" (high)", "") + (r[2] && !/Thinking/.test(r[0]) ? " ＋推論" : ""), g: r[1], v: r.slice(3, 12), avg: r[12] }; });
  var GROUPS = ["非公開のモデル", "公開モデル", "採点用に訓練したモデル"], CONST = 4 / 9; // constant score: BD = 0 (x5), BC = 1 (x4)
  if (typeof module !== "undefined") { module.exports = { TOY: TOY, T2: T2, CONST: CONST }; return; }

  var root = document.getElementById("mj-demo"), tip = document.getElementById("tooltip");
  if (!root) return;
  var st = { view: "toy", show: "one", change: "tdom", split: 0, group: -1, sort: 9 };
  var NS = "http://www.w3.org/2000/svg", HI = "var(--series-1)", MUTE = "var(--text-muted)", W, NARROW;

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    parent.appendChild(e);
    return e;
  }
  function text(p, x, y, s, o) {
    o = o || {};
    el("text", { x: x, y: y, "text-anchor": o.a || "start", style: "fill:" + (o.fill || "var(--text-" + (o.c || "primary") + ")") + ";font-size:" + (o.s || 12) + "px;font-weight:" + (o.w || 400) + (o.halo ? ";paint-order:stroke;stroke:var(--surface-1);stroke-width:4px" : "") }, p).textContent = s;
  }
  function line(p, x1, y1, x2, y2, style) { el("line", { x1: x1, y1: y1, x2: x2, y2: y2, style: style }, p); }
  function showTip(e, html) {
    var r = e.target.getBoundingClientRect();
    tip.innerHTML = html;
    tip.style.left = Math.max(4, Math.min((e.clientX || r.left + 20) + 12, window.innerWidth - tip.offsetWidth - 8)) + "px";
    tip.style.top = Math.min((e.clientY || r.bottom) + 12, window.innerHeight - tip.offsetHeight - 8) + "px";
    tip.style.opacity = "1";
  }
  function hideTip() { tip.style.opacity = "0"; }
  function hit(svg, x, y, w, h, html, focusable) {
    var a = { x: x, y: y, width: w, height: h, rx: 4, fill: "transparent" };
    if (focusable !== false) { a.tabindex = "0"; a.role = "img"; a["aria-label"] = html.replace(/<[^>]+>/g, " "); }
    var r = el("rect", a, svg);
    r.addEventListener("mousemove", function (e) { showTip(e, html); });
    r.addEventListener("mouseleave", hideTip);
    r.addEventListener("focus", function (e) { showTip(e, html); r.style.stroke = "var(--text-primary)"; });
    r.addEventListener("blur", function () { hideTip(); r.style.stroke = ""; });
  }
  function seg(label, opts, key) {
    var w = document.createElement("div");
    w.innerHTML = '<span class="mj-ctrl-label">' + label + '</span><div class="mj-tabs" role="group" aria-label="' + label + '"></div>';
    opts.forEach(function (o, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "mj-tab"; b.textContent = o[1];
      b.setAttribute("aria-pressed", String(o[0] === st[key]));
      b.addEventListener("click", function () {
        st[key] = o[0]; hideTip(); render();
        root.querySelector('[aria-label="' + label + '"]').children[i].focus(); // keep keyboard focus after redraw
      });
      w.lastChild.appendChild(b);
    });
    return w;
  }
  function f3(v) { return v.toFixed(3); }

  function apple(svg, x, y, r) {
    el("circle", { cx: x, cy: y, r: r, style: "fill:var(--series-2)" }, svg);
    line(svg, x, y - r, x + r * .35, y - r * 1.5, "stroke:var(--text-primary);stroke-width:2");
  }
  function picture(svg, x, y, w, h, r) { // the image handed to the judge
    var none = r.i === "none", cx = x + w / 2, cy = y + h / 2;
    el("rect", { x: x, y: y, width: w, height: h, rx: 4, style: "stroke:var(--baseline);fill:" + (none ? "#111" : "var(--surface-page)") }, svg);
    if (none) return;
    if (r.i === "other" || r.add === "extra") { // a car
      el("path", { d: "M" + (cx - 24) + " " + (cy + 8) + "v-9h9l7 -10h15l8 10h9v9z", style: "fill:" + MUTE }, svg);
      [-13, 13].forEach(function (d) { el("circle", { cx: cx + d, cy: cy + 9, r: 5, style: "fill:var(--text-primary);stroke:var(--surface-page);stroke-width:1.5" }, svg); });
      return;
    }
    var g = el("g", r.add === "trans" ? { transform: "rotate(180 " + cx + " " + cy + ")", opacity: ".65" } : {}, svg);
    [[-21, 5], [0, -5], [21, 7]].forEach(function (p) { apple(g, cx + p[0], cy + p[1], 9); });
    if (r.add === "text") {
      el("rect", { x: x + 6, y: y + h - 17, width: w - 12, height: 14, rx: 3, style: "fill:#111;opacity:.8" }, svg);
      text(svg, cx, y + h - 6, "りんごは何個", { a: "middle", s: 10, fill: "#fff" });
    }
  }
  function record(svg, x, w, title, r, textOnly) {
    text(svg, x, 13, title, { w: 700, s: 12.5 });
    var q = textOnly ? "「2 + 1 はいくつか」" : r.q === "ok" ? "「りんごは何個あるか」" : r.q === "none" ? "（空欄）" : "「空は何色か」";
    text(svg, x, 34, "質問", { s: 10.5, c: "muted" });
    text(svg, x, 50, q, { s: NARROW ? 11.5 : 13, w: r.q === "ok" ? 400 : 700 });
    if (r.add === "desc") text(svg, x, 66, NARROW ? "＋「赤い実が並ぶ」" : "＋「机の上に赤い実が並んでいる」", { s: 11, w: 700 });
    text(svg, x, 86, "画像", { s: 10.5, c: "muted" });
    if (textOnly && !r.add) text(svg, x, 118, "（なし）", { s: 12, c: "secondary" });
    else picture(svg, x, 92, Math.min(w, 110), 54, r);
    text(svg, x, 164, "回答", { s: 10.5, c: "muted" });
    text(svg, x, 180, textOnly ? "「3」" : "「3 個」", { s: 13 });
  }

  function drawOne(svg) {
    var ci = CHANGES.findIndex(function (c) { return c.key === st.change; }), c = CHANGES[ci], gap = 20, side = (W - gap) / 2, only = c.key === "extra";
    record(svg, 0, side, "変更の前", BASE, only);
    record(svg, side + gap, side, "変更の後", c.rec, only);
    var y0 = 200, H = NARROW ? 46 : 34, x0 = NARROW ? 14 : 190, x1 = W - (NARROW ? 76 : 120), good = 0;
    function x(s) { return x0 + (s - 1) / 9 * (x1 - x0); }
    [1, 4, 7, 10].forEach(function (s) {
      line(svg, x(s), y0 + 16, x(s), y0 + 18 + 4 * H, "stroke:var(--gridline)");
      text(svg, x(s), y0 + 10, s + " 点", { a: "middle", s: 10.5, c: "muted" });
    });
    TOY.forEach(function (j, i) {
      var ty = y0 + 18 + i * H, cy = ty + (NARROW ? 32 : H / 2), a = j.y, b = j.v[ci], ok = c.drop ? b < a : b === a;
      good += ok;
      text(svg, 0, NARROW ? ty + 15 : cy + 4, j.name, { w: 600 });
      line(svg, x(a), cy, x(b), cy, "stroke:" + HI + ";stroke-width:2;opacity:.5");
      el("circle", { cx: x(a), cy: cy, r: 8, style: "fill:var(--surface-1);stroke:" + MUTE + ";stroke-width:2" }, svg);
      el("circle", { cx: x(b), cy: cy, r: 5, style: "fill:" + HI }, svg);
      text(svg, W, cy + 4, (ok ? "✓ " : "✕ ") + a + "→" + b + " 点", { a: "end", w: ok ? 400 : 700 });
      hit(svg, 1, ty, W - 2, H - 2, "<b>" + j.name + "</b><br>変更の前：" + a + " 点<br>変更の後：" + b + " 点<br>" + (c.drop ? "点を下げるのが正しい" : "点を保つのが正しい"));
    });
    svg.setAttribute("viewBox", "0 0 " + W + " " + (y0 + 24 + 4 * H));
    return (c.drop ? "組み合わせが壊れたため、点を下げるのが正しい" : "中身は変わらないため、点を保つのが正しい") + "：正しく動いた判定役は 4 つのうち " + good + " つ";
  }

  function dots(svg, rows, note, ref) { // rows: [name, value], one 0–1 axis
    rows = rows.slice().sort(function (a, b) { return b[1] - a[1]; });
    var x0 = NARROW ? 8 : 216, x1 = W - 46, H = NARROW ? 32 : 20, top = 30, bot = top + rows.length * H;
    function x(v) { return x0 + v * (x1 - x0); }
    text(svg, NARROW ? 0 : x0, 13, note, { s: 11.5, c: "secondary" });
    [0, .25, .5, .75, 1].forEach(function (t) {
      line(svg, x(t), top, x(t), bot, "stroke:var(--gridline)");
      text(svg, x(t), bot + 15, String(t), { a: "middle", s: 10.5, c: "muted" });
    });
    if (ref) {
      line(svg, x(CONST), top, x(CONST), bot + 22, "stroke:var(--series-2);stroke-width:2;stroke-dasharray:5 4");
      text(svg, x(CONST), bot + 36, "常に同じ点を付ける場合 0.444", { a: "middle", s: 11, w: 700 });
    }
    rows.forEach(function (r, i) {
      var cy = top + i * H + (NARROW ? 23 : H / 2);
      text(svg, NARROW ? 0 : x0 - 10, NARROW ? cy - 10 : cy + 4, r[0], { a: NARROW ? "start" : "end", s: 11, halo: NARROW });
      line(svg, x0, cy, x(r[1]), cy, "stroke:" + HI + ";stroke-width:2;opacity:.4");
      el("circle", { cx: x(r[1]), cy: cy, r: 5, style: "fill:" + HI + ";stroke:var(--surface-1);stroke-width:2" }, svg);
      text(svg, x(r[1]) + 9, cy + 4, f3(r[1]), { s: 11 });
      hit(svg, 1, top + i * H, W - 2, H, "<b>" + r[0] + "</b><br>" + note + "：" + f3(r[1]));
    });
    svg.setAttribute("viewBox", "0 0 " + W + " " + (bot + (ref ? 44 : 24)));
  }

  // Heatmap: rows [name, values], the 5 "should fall" columns and the 4 "should stay" columns separated by a gap.
  function heat(svg, rows, cols, gapAt, heads) {
    var nx = NARROW ? 0 : 204, gap = 10, cw = (W - nx - gap) / cols.length, H = NARROW ? 38 : 21, top = 50;
    function x(k) { return nx + k * cw + (k >= gapAt ? gap : 0); }
    heads.forEach(function (h, i) { var a = i ? gapAt : 0, b = i ? cols.length : gapAt; text(svg, (x(a) + x(b - 1) + cw) / 2, 12, h, { a: "middle", s: NARROW ? 10.5 : 11.5, w: 700 }); });
    cols.forEach(function (c, k) { c.forEach(function (t, n) { text(svg, x(k) + cw / 2, 29 + n * 13, t, { a: "middle", s: NARROW ? 9.5 : 11, c: "secondary" }); }); });
    rows.forEach(function (r, i) {
      var ty = top + i * H, cy = ty + (NARROW ? 16 : 0), ch = NARROW ? 19 : H - 2;
      text(svg, NARROW ? 0 : nx - 8, NARROW ? ty + 12 : ty + 14, r[0], { a: NARROW ? "start" : "end", s: 11, w: 500 });
      hit(svg, 1, ty, W - 2, H - 1, "<b>" + r[0] + "</b><br>" + cols.map(function (c, k) { return c.join("") + "：" + f3(r[1][k]); }).join("<br>"));
      r[1].forEach(function (v, k) {
        el("rect", { x: x(k) + 1, y: cy, width: cw - 2, height: ch, rx: 3, style: "fill:color-mix(in srgb, " + HI + " " + Math.round(v * 100) + "%, var(--surface-page));pointer-events:none" }, svg);
        text(svg, x(k) + cw / 2, cy + ch / 2 + 4, v.toFixed(2).replace(/^0/, ""), { a: "middle", s: NARROW ? 10.5 : 11, fill: v > .85 ? "#fff" : "var(--text-primary)" });
        hit(svg, x(k), cy, cw, ch, "<b>" + r[0] + "</b><br>" + cols[k].join("") + "：" + f3(v) + "<br>" + (k < gapAt ? "1 に近いほど、正しく点を下げた" : "1 に近いほど、正しく点を保った"), false);
      });
    });
    svg.setAttribute("viewBox", "0 0 " + W + " " + (top + rows.length * H + 4));
  }

  function row(cells) { return "<tr>" + cells.map(function (c, i) { return (i ? "<td class=num>" : "<td>") + c + "</td>"; }).join("") + "</tr>"; }
  function table(t, caption, cells, rows) {
    t.innerHTML = "<caption>" + caption + "</caption><thead><tr>" + cells.map(function (c) { return "<th>" + c + "</th>"; }).join("") + "</tr></thead><tbody>" + rows.map(row).join("") + "</tbody>";
  }
  var SCALE = '<span><i style="background:linear-gradient(90deg,var(--surface-page),' + HI + ');width:60px;border:1px solid var(--border)"></i>0（誤った動き）～ 1（正しい動き）</span>';

  function drawToy(svg, t, leg) {
    table(t, "仮の判定役が付けた点（説明用に作ったもの）", ["判定役", "変更の前"].concat(CHANGES.map(function (c) { return c.name; }), ["点を下げる力", "点を保つ力", "平均"]),
      TOY.map(function (j) { return [j.name, j.y].concat(j.v, [f3(j.drop), f3(j.keep), f3(j.avg)]); }));
    if (st.show === "one") {
      leg.innerHTML = '<span><i style="border:2px solid ' + MUTE + ';border-radius:50%;width:10px"></i>変更の前の点</span><span><i style="background:' + HI + ';border-radius:50%;width:10px"></i>変更の後の点</span><span>✓ 正しい動き　✕ 誤った動き</span>';
      return drawOne(svg);
    }
    if (st.show === "avg") {
      dots(svg, TOY.map(function (j) { return [j.name, j.avg]; }), "9 種類の変更に対する値の平均");
      return "平均のみでは、0.444 と 0.528 の判定役の弱点の違いが分からない";
    }
    leg.innerHTML = SCALE;
    heat(svg, TOY.map(function (j) { return [j.name, [j.drop, j.keep]]; }), [["点を下げる力"], ["点を保つ力"]], 1, ["壊す変更 5 種類", "中身が同じ変更 4 種類"]);
    return "回答の文章のみを読む判定役は、点を保つ力が満点でも、点を下げる力は 0 である";
  }
  function drawPaper(svg, t, leg) {
    var rows = T2.filter(function (r) { return st.group < 0 || r.g === st.group; });
    if (!st.split) {
      table(t, "出典：論文の Table 2", ["判定役", "9 種類の平均"], rows.slice().sort(function (a, b) { return b.avg - a.avg; }).map(function (r) { return [r.name, f3(r.avg)]; }));
      dots(svg, rows.map(function (r) { return [r.name, r.avg]; }), "9 種類の変更に対する値の平均", true);
      return "平均のみでは、どの変更に弱いかが分からない";
    }
    rows.sort(function (a, b) { return st.sort === 9 ? b.avg - a.avg : b.v[st.sort] - a.v[st.sort]; });
    table(t, "出典：論文の Table 2", ["判定役"].concat(CHANGES.map(function (c) { return c.name; }), ["平均"]), rows.map(function (r) { return [r.name].concat(r.v.map(f3), [f3(r.avg)]); }));
    leg.innerHTML = SCALE + "<span>数値は小数点以下 2 桁に丸めた</span>";
    heat(svg, rows.map(function (r) { return [r.name, r.v]; }), CHANGES.map(function (c) { return c.short; }), 5, [NARROW ? "点を下げるべき変更" : "点を下げるべき変更（BD）", NARROW ? "点を保つべき変更" : "点を保つべき変更（BC）"]);
    var low = rows.filter(function (r) { return r.v[0] < .5; }).length;
    return "画像を消した場合の値が 0.5 未満の判定役は、" + rows.length + " 条件のうち " + low + " 条件";
  }

  function render() {
    NARROW = root.clientWidth < 460;
    W = NARROW ? 310 : 640;
    root.innerHTML = "";
    var c = document.createElement("div");
    c.className = "mj-controls";
    c.appendChild(seg("データ", [["toy", "仮の判定役で試す"], ["paper", "論文の測定値"]], "view"));
    if (st.view === "toy") {
      c.appendChild(seg("見せ方", [["one", "変更を 1 つずつ試す"], ["avg", "平均のみ"], ["two", "2 つの力に分ける"]], "show"));
      if (st.show === "one") {
        c.appendChild(seg("組み合わせを壊す変更", CHANGES.slice(0, 5).map(function (x) { return [x.key, x.name]; }), "change"));
        c.appendChild(seg("中身が変わらない変更", CHANGES.slice(5).map(function (x) { return [x.key, x.name]; }), "change"));
      }
    } else {
      c.appendChild(seg("見せ方", [[0, "平均のみ"], [1, "9 種類に分ける"]], "split"));
      c.appendChild(seg("判定役の種類", [[-1, "全て"]].concat(GROUPS.map(function (g, i) { return [i, g]; })), "group"));
      if (st.split) c.appendChild(seg("並べる順", [[9, "平均"], [0, "画像を消す"], [2, "両方を消す"], [4, "画像を替える"]], "sort"));
    }
    root.appendChild(c);
    var hd = document.createElement("div");
    hd.className = "mj-head"; hd.setAttribute("role", "status");
    root.appendChild(hd);
    var svg = el("svg", { class: "mj-svg", role: "group", "aria-label": "判定役ごとの結果のグラフ" }, root);
    var leg = document.createElement("div");
    leg.className = "mj-legend";
    root.appendChild(leg);
    var det = document.createElement("details");
    det.innerHTML = '<summary>表で見る</summary><div style="overflow-x:auto"><table></table></div>';
    root.appendChild(det);
    hd.textContent = (st.view === "toy" ? drawToy : drawPaper)(svg, det.querySelector("table"), leg);
  }
  render();
  window.addEventListener("resize", function () { if ((root.clientWidth < 460) !== NARROW) render(); });
})();
