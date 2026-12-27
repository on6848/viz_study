// Demo for "VisJudge-Bench" (Xie et al., ICLR 2026, arXiv:2510.22373).
// "見せ方を変える" uses synthetic data. CASES: Figures 6 and 7. MEANS: Figure 4. SCORES: Table 3.
(function () {
  "use strict";
  var root = document.getElementById("vj-demo");
  var tip = document.getElementById("tooltip");
  if (!root) return;

  var SHOPS = [["A 店", 82], ["B 店", 86], ["C 店", 90], ["D 店", 96]]; // synthetic
  var CASES = [
    ["雑然としたツリーマップ", 1.67, [["Qwen2.5-VL-7B", 3.67], ["Gemini-2.0-Flash", 3.33], ["GPT-5", 3.17], ["Claude-4-Sonnet", 3.08], ["VisJudge", 2.00]]],
    ["棒グラフと地図の組", 1.76, [["Qwen2.5-VL-7B", 3.67], ["GPT-5", 3.17], ["Gemini-2.0-Flash", 3.00], ["Claude-4-Sonnet", 2.94], ["VisJudge", 1.94]]],
    ["財務のダッシュボード", 4.17, [["Claude-4-Sonnet", 3.83], ["VisJudge", 3.83], ["GPT-5", 3.56], ["Gemini-2.5-Pro", 2.94]]],
    ["2 つの縦軸を持つ棒グラフ", 3.56, [["Claude-4-Sonnet", 3.89], ["GPT-5", 3.44], ["VisJudge", 3.00], ["Gemini-2.5-Pro", 2.33]]]
  ];
  var MEANS = [["Qwen2.5-VL-7B", 3.89], ["Claude-3.5-Sonnet", 3.87], ["Gemini-2.0-Flash", 3.64], ["Claude-4-Sonnet", 3.56], ["GPT-4o", 3.53], ["GPT-5", 3.36], ["VisJudge", 3.11], ["Gemini-2.5-Pro", 3.02]];
  var ITEMS = ["総合", "データの忠実さ", "読み取りやすさ", "発見のしやすさ", "様式", "配置", "配色"];
  // model: [MAE x7, correlation x7], in the order of ITEMS
  var SCORES = {
    "Claude-3.5-Sonnet": [0.824, 0.978, 0.904, 1.154, 0.783, 0.94, 0.862, 0.395, 0.325, 0.492, 0.365, 0.455, 0.137, 0.259],
    "Claude-4-Sonnet": [0.622, 0.841, 0.757, 0.832, 0.679, 0.734, 0.785, 0.465, 0.393, 0.55, 0.452, 0.421, 0.163, 0.228],
    "Gemini-2.0-Flash": [0.682, 0.829, 0.912, 0.82, 0.638, 0.729, 0.798, 0.395, 0.372, 0.459, 0.417, 0.459, 0.157, 0.209],
    "Gemini-2.5-Pro": [0.662, 1.243, 0.945, 0.9, 0.84, 0.918, 0.98, 0.265, 0.178, 0.379, 0.353, 0.445, 0.193, 0.208],
    "GPT-4o": [0.61, 0.988, 0.806, 0.744, 0.609, 0.695, 0.657, 0.482, 0.381, 0.539, 0.442, 0.471, 0.277, 0.363],
    "GPT-5": [0.553, 0.862, 0.781, 0.778, 0.649, 0.699, 0.682, 0.428, 0.255, 0.439, 0.382, 0.463, 0.276, 0.295],
    "Qwen2.5-VL-3B": [0.821, 1.085, 1.258, 1.088, 0.723, 0.727, 0.808, 0.272, 0.199, 0.222, 0.275, 0.338, 0.13, 0.155],
    "Qwen2.5-VL-7B": [0.847, 1.171, 1.296, 0.858, 0.756, 0.812, 0.772, 0.341, 0.341, 0.352, 0.281, 0.357, 0.149, 0.155],
    "Qwen2.5-VL-32B": [0.703, 0.909, 0.987, 0.801, 0.678, 0.761, 0.719, 0.435, 0.348, 0.468, 0.408, 0.449, 0.2, 0.268],
    "Qwen2.5-VL-72B": [0.702, 0.999, 0.926, 0.811, 0.663, 0.735, 0.717, 0.44, 0.331, 0.479, 0.416, 0.435, 0.165, 0.251],
    "InternVL3-8B": [0.793, 1.234, 1.193, 0.87, 0.679, 0.759, 0.753, 0.409, 0.323, 0.407, 0.344, 0.419, 0.216, 0.17],
    "Llava-v1.6-7B": [0.724, 0.929, 1.124, 0.939, 0.801, 0.814, 0.818, 0.18, 0.201, 0.137, 0.16, 0.188, 0.064, 0.076],
    "VisJudge": [0.421, 0.661, 0.648, 0.677, 0.58, 0.545, 0.604, 0.687, 0.574, 0.628, 0.576, 0.568, 0.513, 0.385]
  };

  var st = { view: "look", axis: "cut", label: "off", color: "many", metric: "mae", item: 0 };
  var NS = "http://www.w3.org/2000/svg", HI = "var(--series-1)", BASE = "var(--text-muted)", W, NARROW;

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    parent.appendChild(e);
    return e;
  }
  function text(p, x, y, s, o) {
    o = o || {};
    el("text", { x: x, y: y, "text-anchor": o.a || "start", style: "fill:var(--text-" + (o.c || "primary") + ");font-size:" + (o.s || 12) + "px;font-weight:" + (o.w || 400) }, p).textContent = s;
  }
  function showTip(e, html) {
    var r = e.target.getBoundingClientRect();
    tip.innerHTML = html;
    tip.style.left = Math.max(4, Math.min((e.clientX || r.left + 40) + 12, window.innerWidth - tip.offsetWidth - 8)) + "px";
    tip.style.top = (e.clientY || r.bottom) + 12 + "px";
    tip.style.opacity = "1";
  }
  function hideTip() { tip.style.opacity = "0"; }
  function hit(svg, x, y, w, h, html) {
    var r = el("rect", { x: x, y: y, width: w, height: h, fill: "transparent", tabindex: "0", role: "img", "aria-label": html.replace(/<[^>]+>/g, " ") }, svg);
    r.addEventListener("mousemove", function (e) { showTip(e, html); });
    r.addEventListener("mouseleave", hideTip);
    r.addEventListener("focus", function (e) { showTip(e, html); r.style.stroke = HI; });
    r.addEventListener("blur", function () { hideTip(); r.style.stroke = ""; });
  }
  function seg(label, key, opts) {
    var w = document.createElement("div");
    w.innerHTML = '<span class="vj-ctrl-label">' + label + '</span><div class="vj-tabs" role="group" aria-label="' + label + '"></div>';
    opts.forEach(function (o, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "vj-tab"; b.textContent = o[1];
      b.setAttribute("aria-pressed", String(o[0] === st[key]));
      b.addEventListener("click", function () {
        st[key] = o[0]; hideTip(); render();
        root.querySelector('[aria-label="' + label + '"]').children[i].focus(); // keep keyboard focus after redraw
      });
      w.lastChild.appendChild(b);
    });
    return w;
  }
  function fmt(v, d) { return v.toFixed(d); }
  function tableHTML(cap, head, rows) {
    return "<caption>" + cap + "</caption><thead><tr>" + head.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) { return "<tr>" + r.map(function (c, i) { return i ? "<td class=num>" + c + "</td>" : "<td>" + c + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody>";
  }

  // Rows of dots on one axis. o: {lo, hi, step, d, ref, refLabel, tip}. With ref, the stem runs from ref to the dot.
  function dots(svg, x0, x1, y, title, rows, o) {
    var lw = 122, a = x0 + lw, b = x1 - 40, H = 23, top = y + (o.ref != null ? 42 : 26), bot = top + rows.length * H;
    var x = function (v) { return a + (v - o.lo) / (o.hi - o.lo) * (b - a); };
    text(svg, x0, y + 13, title, { w: 700, s: 13 });
    for (var t = o.lo; t <= o.hi + 1e-9; t += o.step) {
      el("line", { x1: x(t), x2: x(t), y1: top, y2: bot, style: "stroke:var(--gridline)" }, svg);
      text(svg, x(t), bot + 14, String(+t.toFixed(2)), { a: "middle", s: 10.5, c: "secondary" });
    }
    if (o.ref != null) {
      el("line", { x1: x(o.ref), x2: x(o.ref), y1: top - 4, y2: bot, style: "stroke:var(--text-primary);stroke-width:2" }, svg);
      text(svg, x(o.ref), top - 9, "人 " + fmt(o.ref, 2), { a: "middle", s: 11.5, w: 700 });
    }
    rows.forEach(function (r, i) {
      var cy = top + i * H + H / 2, on = r[0] === "VisJudge", c = on ? HI : BASE;
      text(svg, a - 10, cy + 4, r[0], { a: "end", s: 11.5, w: on ? 700 : 400 });
      el("line", { x1: x(o.ref != null ? o.ref : o.lo), x2: x(r[1]), y1: cy, y2: cy, style: "stroke:" + c + ";stroke-width:2;opacity:.55" }, svg);
      el("circle", { cx: x(r[1]), cy: cy, r: 5, style: "fill:" + c + ";stroke:var(--surface-1);stroke-width:2" }, svg);
      text(svg, x1, cy + 4, fmt(r[1], o.d), { a: "end", s: 11.5, w: on ? 700 : 400 });
      hit(svg, x0 + 1, top + i * H, x1 - x0 - 2, H, "<b>" + r[0] + "</b><br>" + o.tip(r[1]));
    });
    return bot + 24;
  }
  function diffTip(ref) {
    return function (v) { return "AI の点：" + fmt(v, 2) + "<br>人の点：" + fmt(ref, 2) + "<br>差：" + (v >= ref ? "+" : "−") + fmt(Math.abs(v - ref), 2); };
  }

  function drawLook(svg, table) {
    var lo = st.axis === "cut" ? 80 : 0, w = NARROW ? W : 360, x0 = 44, y0 = 28, h = 170, bw = 40, gap = (w - x0 - 16) / 4;
    var y = function (v) { return y0 + h - (v - lo) / (100 - lo) * h; };
    if (st.label === "on") text(svg, 0, 14, "店ごとの来客数（1 日の人数）", { w: 700, s: 13 });
    for (var k = 0; k <= 4; k++) {
      var t = lo + (100 - lo) * k / 4;
      el("line", { x1: x0, x2: w, y1: y(t), y2: y(t), style: "stroke:var(--gridline)" }, svg);
      if (st.label === "on") text(svg, x0 - 6, y(t) + 4, String(t), { a: "end", s: 11, c: "secondary" });
    }
    SHOPS.forEach(function (s, i) {
      var cx = x0 + gap * i + gap / 2, col = st.color === "many" ? ["var(--series-8)", "var(--series-4)", "var(--series-6)", "var(--series-5)"][i] : HI;
      el("rect", { x: cx - bw / 2, y: y(s[1]), width: bw, height: y(lo) - y(s[1]), rx: 3, style: "fill:" + col }, svg);
      if (st.label === "on") { text(svg, cx, y0 + h + 17, s[0], { a: "middle" }); text(svg, cx, y(s[1]) - 5, String(s[1]), { a: "middle", s: 11.5 }); }
      hit(svg, cx - gap / 2, y0, gap, h, "<b>" + s[0] + "</b><br>来客数：" + s[1] + " 人");
    });
    var ratio = (96 - lo) / (82 - lo), rx = NARROW ? 0 : w + 34, ry = NARROW ? y0 + h + 44 : 40;
    [["忠実さ", st.axis === "zero", st.axis === "zero" ? "右端の棒の長さは左端の 1.2 倍" : "右端の棒の長さは左端の " + fmt(ratio, 0) + " 倍", "データの値は 1.2 倍"],
     ["伝わりやすさ", st.label === "on", st.label === "on" ? "何の値かを読み取れる" : "何の値かを読み取れない", st.label === "on" ? "題名・店名・目盛りの数字がある" : "題名・店名・目盛りの数字がない"],
     ["美しさ", st.color === "one", st.color === "one" ? "色が 1 色にそろっている" : "4 色に意味の違いがない", st.color === "one" ? "棒の高さに注意が向く" : "色ごとに意味があると誤解される"]
    ].forEach(function (r, i) {
      var yy = ry + i * 62;
      el("circle", { cx: rx + 11, cy: yy, r: 10, style: "fill:" + (r[1] ? HI : "none") + ";stroke:" + (r[1] ? HI : "var(--text-secondary)") + ";stroke-width:1.5" }, svg);
      el("path", { d: r[1] ? "M-5 0l3.5 4L5-4" : "M-4-4L4 4M4-4L-4 4", transform: "translate(" + (rx + 11) + " " + yy + ")", style: "fill:none;stroke:" + (r[1] ? "#fff" : "var(--text-secondary)") + ";stroke-width:2" }, svg);
      text(svg, rx + 30, yy + 4, r[0] + "：" + (r[1] ? "問題なし" : "問題あり"), { w: 700, s: 13 });
      text(svg, rx + 30, yy + 21, r[2], { s: 12 });
      text(svg, rx + 30, yy + 37, r[3], { s: 11.5, c: "secondary" });
    });
    svg.setAttribute("viewBox", "0 0 " + W + " " + (NARROW ? ry + 172 : 232));
    table.innerHTML = tableHTML("合成データ：店ごとの来客数", ["店", "来客数（人）"], SHOPS);
    var bad = (st.axis === "cut") + (st.label === "off") + (st.color === "many");
    return bad ? "同じ 4 つの値の図に、問題が " + bad + " 点ある" : "3 つの観点の問題がなくなり、4 店の差が小さいことを読み取れる";
  }

  function drawCases(svg, table) {
    var gap = 28, pw = NARROW ? W : (W - gap) / 2, y = 0;
    CASES.forEach(function (c, i) {
      var col = NARROW ? 0 : i % 2;
      var b = dots(svg, col * (pw + gap), col * (pw + gap) + pw, y, "図" + "ABCD"[i] + "：" + c[0], c[2], { lo: 1, hi: 5, step: 1, d: 2, ref: c[1], tip: diffTip(c[1]) });
      if (NARROW || col) y = b + 14;
    });
    svg.setAttribute("viewBox", "0 0 " + W + " " + y);
    table.innerHTML = tableHTML("4 つの図の点（1〜5 点）、出典：論文の Fig. 6 と Fig. 7", ["採点者", "図A", "図B", "図C", "図D"],
      [["人"].concat(CASES.map(function (c) { return fmt(c[1], 2); }))].concat(["VisJudge", "GPT-5", "Claude-4-Sonnet", "Qwen2.5-VL-7B", "Gemini-2.0-Flash", "Gemini-2.5-Pro"].map(function (m) {
        return [m].concat(CASES.map(function (c) { var r = c[2].filter(function (q) { return q[0] === m; })[0]; return r ? fmt(r[1], 2) : "掲載なし"; }));
      })));
    return "図A と図B では、訓練していない AI の点が全て人より 1 点以上高い";
  }

  function drawMeans(svg, table) {
    var y = dots(svg, 0, W, 0, "648 枚に付けた点の平均", MEANS, { lo: 1, hi: 5, step: 1, d: 2, ref: 3.13, tip: diffTip(3.13) });
    svg.setAttribute("viewBox", "0 0 " + W + " " + y);
    table.innerHTML = tableHTML("点の平均（1〜5 点）、出典：論文の Fig. 4", ["採点者", "平均"], [["人", "3.13"]].concat(MEANS.map(function (r) { return [r[0], fmt(r[1], 2)]; })));
    return "訓練していない 7 種類の AI のうち、6 種類の平均が人より高い";
  }

  function drawScores(svg, table) {
    var mae = st.metric === "mae", off = mae ? 0 : 7;
    var rows = Object.keys(SCORES).map(function (m) { return [m, SCORES[m][off + st.item]]; });
    rows.sort(function (a, b) { return mae ? a[1] - b[1] : b[1] - a[1]; });
    var y = dots(svg, 0, W, 0, ITEMS[st.item] + (mae ? "：人の点とのずれ（短いほど良い）" : "：人の点との相関係数（長いほど良い）"), rows,
      { lo: 0, hi: mae ? 1.4 : 1, step: 0.2, d: 3, tip: function (v) { return ITEMS[st.item] + "の" + (mae ? "ずれの平均：" + fmt(v, 3) + " 点" : "相関係数：" + fmt(v, 3)); } });
    svg.setAttribute("viewBox", "0 0 " + W + " " + y);
    table.innerHTML = tableHTML((mae ? "人の点とのずれ（MAE、点）" : "人の点との相関係数（Pearson）") + "、出典：論文の Table 3", ["モデル"].concat(ITEMS),
      Object.keys(SCORES).map(function (m) { return [m].concat(SCORES[m].slice(off, off + 7).map(function (v) { return fmt(v, 3); })); }));
    var rank = rows.map(function (r) { return r[0]; }).indexOf("VisJudge"), next = rows[rank ? 0 : 1];
    return "VisJudge は 13 種類の中で " + (rank + 1) + " 位（" + fmt(rows[rank][1], 3) + "）、" + (rank ? "1 位" : "2 位") + "は " + next[0] + "（" + fmt(next[1], 3) + "）";
  }

  function render() {
    NARROW = root.clientWidth < 520;
    W = NARROW ? 330 : 680;
    root.innerHTML = "";
    var c = document.createElement("div");
    c.className = "vj-controls";
    c.appendChild(seg("調べる内容", "view", [["look", "見せ方を変える"], ["cases", "4 つの図の採点"], ["means", "点の平均"], ["scores", "AI ごとの成績"]]));
    if (st.view === "look") {
      c.appendChild(seg("縦軸の始まり", "axis", [["cut", "80 から"], ["zero", "0 から"]]));
      c.appendChild(seg("題名と目盛りの数字", "label", [["off", "なし"], ["on", "あり"]]));
      c.appendChild(seg("棒の色", "color", [["many", "4 色"], ["one", "1 色"]]));
    }
    if (st.view === "scores") {
      c.appendChild(seg("測り方", "metric", [["mae", "点のずれ"], ["corr", "相関係数"]]));
      c.appendChild(seg("評価項目", "item", ITEMS.map(function (n, i) { return [i, n]; })));
    }
    root.appendChild(c);
    var head = document.createElement("div");
    head.className = "vj-head";
    head.setAttribute("role", "status");
    root.appendChild(head);
    var svg = el("svg", { class: "vj-svg", role: "group", "aria-label": "選んだ内容のグラフ" }, root);
    if (st.view !== "look") {
      var leg = document.createElement("div");
      leg.className = "vj-legend";
      leg.innerHTML = '<span><i style="background:' + HI + '"></i>VisJudge（訓練後）</span><span><i style="background:' + BASE + '"></i>訓練していない AI</span>' + (st.view === "scores" ? "" : '<span><b></b>人の点</span>');
      root.appendChild(leg);
    }
    var det = document.createElement("details");
    det.innerHTML = '<summary>表で見る</summary><div style="overflow-x:auto"><table></table></div>';
    root.appendChild(det);
    head.textContent = { look: drawLook, cases: drawCases, means: drawMeans, scores: drawScores }[st.view](svg, det.querySelector("table"));
  }
  render();
  window.addEventListener("resize", function () { if ((root.clientWidth < 520) !== NARROW) render(); });
})();
