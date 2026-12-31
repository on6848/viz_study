// Demo for "Calibrating MLLM-as-a-judge via Multimodal Bayesian Prompt Ensembles" (Slyman et al., arXiv:2509.08777).
// "synthetic" view: simulated judgments; weights are the closed-form optimum of Eq. 5 (BPE) and its per-group form (MMB).
// "paper" view: values printed in Table 1 of the paper.
(function () {
  "use strict";
  var root = document.getElementById("mm-demo");
  var tip = document.getElementById("tooltip");
  if (!root) return;

  var GROUPS = ["風景の絵", "宇宙の絵", "写真"];
  var PROMPTS = ["風景画家", "デザイナー", "写真家", "役割なし"], SHORT = ["風", "デ", "写", "無"];
  var METHODS = [["avg", "単純平均"], ["bpe", "BPE"], ["mmb", "MMB"]];
  var DRAWS = 40, TEST = 1000, BINS = 5;

  // Table 1: [prompts][metric][validation samples] = [Std., Best, Avg., BPE, MMB]
  var ROWS = ["無作為に選んだ 1 つ", "検証用データで最良の 1 つ", "単純平均", "BPE", "MMB（提案手法）"];
  var T1 = {
    5: { ece: { 5: [.238, .155, .155, .127, .113], 10: [.239, .132, .155, .121, .108], 20: [.243, .130, .155, .120, .108], 50: [.261, .122, .155, .121, .107] },
      mce: { 5: [.399, .351, .286, .305, .245], 10: [.406, .320, .286, .304, .239], 20: [.411, .313, .286, .308, .241], 50: [.424, .310, .286, .307, .236] },
      pr: { 5: [.731, .812, .835, .830, .835], 10: [.731, .841, .835, .847, .838], 20: [.724, .842, .835, .849, .838], 50: [.708, .853, .835, .853, .839] } },
    10: { ece: { 5: [.271, .150, .142, .121, .092], 10: [.260, .134, .142, .120, .095], 20: [.260, .127, .142, .114, .091], 50: [.267, .121, .142, .116, .088] },
      mce: { 5: [.409, .346, .250, .291, .201], 10: [.401, .328, .250, .293, .196], 20: [.401, .317, .250, .285, .189], 50: [.408, .301, .250, .289, .188] },
      pr: { 5: [.694, .818, .844, .835, .844], 10: [.702, .842, .844, .837, .844], 20: [.702, .847, .844, .848, .845], 50: [.696, .854, .844, .851, .845] } },
    20: { ece: { 5: [.263, .153, .133, .111, .080], 10: [.265, .135, .133, .117, .082], 20: [.270, .126, .133, .114, .080], 50: [.267, .117, .133, .113, .076] },
      mce: { 5: [.422, .342, .210, .274, .172], 10: [.422, .324, .210, .288, .169], 20: [.426, .311, .210, .279, .160], 50: [.422, .291, .210, .275, .154] },
      pr: { 5: [.716, .812, .849, .841, .847], 10: [.713, .835, .849, .841, .848], 20: [.708, .847, .849, .844, .848], 50: [.708, .855, .849, .851, .849] } }
  };
  var METRIC = {
    ece: ["自信と正解率のずれの平均（ECE）", "左ほど良い", .3],
    mce: ["自信と正解率のずれの最大（MCE）", "左ほど良い", .5],
    pr: ["良い画像を見分ける力（AUC-PR）", "右ほど良い", 1]
  };

  function softmax(L) {
    var m = Math.max.apply(null, L), e = L.map(function (v) { return Math.exp(v - m); }), t = e.reduce(function (a, b) { return a + b; });
    return e.map(function (v) { return v / t; });
  }
  // own: share of an image's membership that goes to its own group (1/3 = no grouping).
  function simulate(M, own) {
    var s = 2025, I = [0, 1, 2], A = [0, 1, 2, 3];
    function rnd() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
    function normal() { return Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd()); }
    function make(n) { // p[a] = probability that prompt a gives to the image people preferred
      var out = [];
      for (var i = 0; i < n; i++) {
        var u = rnd(), g = u < 0.5 ? 0 : u < 0.75 ? 1 : 2, shared = normal();
        out.push({ g: g, p: A.map(function (a) {
          var e = Math.sqrt(0.85) * shared + Math.sqrt(0.15) * normal();
          var q = a === 3 ? [0.35, 7] : a === g ? [1.2, 2.8] : [0.75, 4]; // [skill, steepness]
          return 1 / (1 + Math.exp(-q[1] * (q[0] + e)));
        }) });
      }
      return out;
    }
    function aff(g, z) { return g === z ? own : (1 - own) / 2; }
    var test = make(TEST), R = {};
    METHODS.forEach(function (m) {
      R[m[0]] = { acc: 0, bins: [], w: I.map(function () { return [0, 0, 0, 0]; }) };
      for (var b = 0; b < BINS; b++) R[m[0]].bins.push([0, 0, 0]);
    });
    for (var d = 0; d < DRAWS; d++) {
      var val = make(50).slice(0, M);
      var fit = function (weight) {
        return softmax(A.map(function (a) { return val.reduce(function (t, v) { return t + weight(v) * Math.log(Math.max(v.p[a], 1e-6)); }, 0); }));
      };
      var one = fit(function () { return 1; }), per = I.map(function (z) { return fit(function (v) { return aff(v.g, z); }); });
      var W = {
        avg: I.map(function () { return [.25, .25, .25, .25]; }), bpe: [one, one, one],
        mmb: I.map(function (g) { return A.map(function (a) { return I.reduce(function (t, z) { return t + aff(g, z) * per[z][a]; }, 0); }); })
      };
      METHODS.forEach(function (m) {
        var r = R[m[0]], w = W[m[0]];
        w.forEach(function (row, g) { row.forEach(function (v, a) { r.w[g][a] += v / DRAWS; }); });
        test.forEach(function (t) {
          var p = w[t.g].reduce(function (x, v, a) { return x + v * t.p[a]; }, 0), c = Math.max(p, 1 - p), ok = +(p > 0.5);
          var b = r.bins[Math.min(BINS - 1, Math.floor((c - 0.5) * 2 * BINS))];
          r.acc += ok; b[0]++; b[1] += c; b[2] += ok;
        });
      });
    }
    METHODS.forEach(function (m) {
      var r = R[m[0]], n = DRAWS * TEST;
      r.acc = r.acc / n * 100;
      r.ece = r.bins.reduce(function (t, b) { return t + Math.abs(b[1] - b[2]); }, 0) / n;
      r.bins = r.bins.map(function (b) { return b[0] ? { share: b[0] / n * 100, conf: b[1] / b[0] * 100, acc: b[2] / b[0] * 100 } : null; });
    });
    return R;
  }

  var st = { view: "syn", show: "acc", M: 20, own: 0.9, metric: "ece", prompts: 10, samples: 20 };
  var NS = "http://www.w3.org/2000/svg", HI = "var(--series-1)", BASE = "var(--text-muted)", GAP = "var(--series-2)", W, NARROW;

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
  function line(p, x1, y1, x2, y2, style) { el("line", { x1: x1, y1: y1, x2: x2, y2: y2, style: style }, p); }
  function showTip(e, html) {
    var r = e.target.getBoundingClientRect();
    tip.innerHTML = html;
    tip.style.left = Math.max(4, Math.min((e.clientX || r.left + 20) + 12, window.innerWidth - tip.offsetWidth - 8)) + "px";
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
  function seg(label, opts, key) {
    var w = document.createElement("div");
    w.innerHTML = '<span class="mm-ctrl-label">' + label + '</span><div class="mm-tabs" role="group" aria-label="' + label + '"></div>';
    opts.forEach(function (o, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "mm-tab"; b.textContent = o[1];
      b.setAttribute("aria-pressed", String(o[0] === st[key]));
      b.addEventListener("click", function () {
        st[key] = o[0]; hideTip(); render();
        root.querySelector('[aria-label="' + label + '"]').children[i].focus(); // keep keyboard focus after redraw
      });
      w.lastChild.appendChild(b);
    });
    return w;
  }

  // Rows of dots on one axis starting at 0.
  function dots(svg, rows, max, fmt, note) {
    var x0 = NARROW ? 14 : 190, x1 = W - 56, H = NARROW ? 40 : 30, top = 24, bot = top + rows.length * H;
    function x(v) { return x0 + v / max * (x1 - x0); }
    text(svg, x0, 12, note, { s: 11.5, c: "secondary" });
    for (var k = 0; k <= 5; k++) {
      line(svg, x(max * k / 5), top, x(max * k / 5), bot, "stroke:var(--gridline)");
      text(svg, x(max * k / 5), bot + 15, fmt(max * k / 5, true), { a: "middle", s: 10.5, c: "muted" });
    }
    rows.forEach(function (r, i) {
      var cy = top + i * H + (NARROW ? 28 : H / 2), c = r[2] ? HI : BASE;
      text(svg, NARROW ? x0 : x0 - 12, NARROW ? cy - 12 : cy + 4, r[0], { a: NARROW ? "start" : "end", w: r[2] ? 700 : 400 });
      line(svg, x0, cy, x(r[1]), cy, "stroke:" + c + ";stroke-width:2;opacity:.5");
      el("circle", { cx: x(r[1]), cy: cy, r: 5.5, style: "fill:" + c + ";stroke:var(--surface-1);stroke-width:2" }, svg);
      text(svg, x(r[1]) + 10, cy + 4, fmt(r[1]), { s: 11.5, w: r[2] ? 700 : 400 });
      hit(svg, 1, top + i * H, W - 2, H, "<b>" + r[0] + "</b><br>" + r[3] + "：" + fmt(r[1]));
    });
    return bot + 24;
  }

  function reliability(svg, x0, w, name, r, first) {
    var L = NARROW ? (first ? 22 : 4) : 34, px = x0 + L, side = w - (NARROW ? 22 : 34) - 6, y0 = 40, y1 = y0 + side;
    function x(v) { return px + (v - 50) / 50 * side; }
    function y(v) { return y1 - (v - 50) / 50 * side; }
    var c = name === "MMB" ? HI : "var(--text-secondary)";
    text(svg, px, 14, name, { w: 700, s: 13 });
    text(svg, px, 30, (NARROW ? "ずれ " : "ずれの平均 ") + (r.ece * 100).toFixed(1) + (NARROW ? "" : " ポイント"), { s: 11.5, w: name === "MMB" ? 700 : 400 });
    el("rect", { x: px, y: y0, width: side, height: side, style: "fill:none;stroke:var(--gridline)" }, svg);
    [50, 75, 100].forEach(function (t) {
      if (t === 75) { line(svg, px, y(t), px + side, y(t), "stroke:var(--gridline)"); line(svg, x(t), y0, x(t), y1, "stroke:var(--gridline)"); }
      if (!NARROW || t !== 75) text(svg, x(t), y1 + 14, t + (NARROW ? "" : "%"), { a: t === 50 ? "start" : t === 100 ? "end" : "middle", s: 10, c: "muted" });
      if (!NARROW || first) text(svg, px - 4, y(t) + 4, t + (NARROW ? "" : "%"), { a: "end", s: 10, c: "muted" });
    });
    line(svg, x(50), y(50), x(100), y(100), "stroke:var(--text-primary);stroke-width:1;stroke-dasharray:4 3");
    var pts = r.bins.filter(Boolean);
    pts.forEach(function (b) { line(svg, x(b.conf), y(b.conf), x(b.conf), y(Math.max(50, b.acc)), "stroke:" + GAP + ";stroke-width:" + (NARROW ? 3 : 5) + ";opacity:.75"); });
    el("polyline", { points: pts.map(function (b) { return x(b.conf) + "," + y(Math.max(50, b.acc)); }).join(" "), style: "fill:none;stroke:" + c + ";stroke-width:2" }, svg);
    pts.forEach(function (b) {
      el("circle", { cx: x(b.conf), cy: y(Math.max(50, b.acc)), r: NARROW ? 3.5 : 5, style: "fill:" + c + ";stroke:var(--surface-1);stroke-width:1.5" }, svg);
      hit(svg, x(b.conf) - side / 10, y0, side / 5, side, "<b>" + name + "</b><br>自信の平均：" + b.conf.toFixed(1) + "%<br>実際の正解率：" + b.acc.toFixed(1) + "%<br>全体に占める判定の割合：" + b.share.toFixed(1) + "%");
    });
    return y1;
  }

  function weights(svg, x0, w, name, r, first) {
    var y0 = 24, H = 62, bw = (w - 12) / 4, c = name === "MMB" ? HI : BASE;
    text(svg, x0, 14, name, { w: 700, s: 13 });
    GROUPS.forEach(function (g, i) {
      var top = y0 + i * (H + 34), base = top + 16 + H;
      text(svg, x0, top + 11, g, { s: 11.5, c: "secondary" });
      line(svg, x0, base, x0 + w - 12, base, "stroke:var(--baseline)");
      r.w[i].forEach(function (v, a) {
        var h = Math.max(1, v * H), bx = x0 + a * bw;
        el("rect", { x: bx + 2, y: base - h, width: bw - 4, height: h, rx: 2, style: "fill:" + c + ";opacity:" + (a === i ? 1 : 0.4) }, svg);
        text(svg, bx + bw / 2, base + 12, SHORT[a], { a: "middle", s: 10, c: a === i ? "primary" : "muted", w: a === i ? 700 : 400 });
        hit(svg, bx, top + 14, bw, H + 14, "<b>" + name + "</b>：" + GROUPS[i] + "を判定するとき<br>「" + PROMPTS[a] + "」のプロンプトの重み：" + (v * 100).toFixed(0) + "%");
      });
    });
    return y0 + 3 * (H + 34) + 4;
  }

  function drawSyn(svg, table, leg) {
    var R = simulate(st.M, st.own), y = 0, gap = NARROW ? 6 : 16, w = (W - gap * 2) / 3;
    if (st.show === "acc") {
      y = dots(svg, METHODS.map(function (m) { return [m[1], R[m[0]].acc, m[0] === "mmb", "正解率"]; }), 100, function (v, t) { return v.toFixed(t ? 0 : 1) + "%"; }, "人の好みと一致した判定の割合（右ほど良い）");
    } else {
      METHODS.forEach(function (m, i) { y = (st.show === "rel" ? reliability : weights)(svg, i * (w + gap) + (st.show === "rel" ? 0 : 4), w, m[1], R[m[0]], i === 0); });
      if (st.show === "rel") { text(svg, W / 2, y + 30, "横軸：判定役の自信　縦軸：実際の正解率", { a: "middle", s: 11.5, c: "secondary" }); y += 38; }
    }
    if (st.show === "rel") leg.innerHTML = '<span><i style="height:0;border-top:2px dashed var(--text-primary);border-radius:0"></i>自信＝正解率</span><span><i style="background:' + GAP + '"></i>自信と正解率のずれ</span>';
    if (st.show === "w") leg.innerHTML = PROMPTS.map(function (p, i) { return "<span><b>" + SHORT[i] + "</b>：" + p + "</span>"; }).join("") + "<span>濃い棒：その画像に合うプロンプト</span>";
    svg.setAttribute("viewBox", "0 0 " + W + " " + y);
    table.innerHTML = st.show === "w"
      ? "<caption>プロンプトの重み（%、合成データ）</caption><thead><tr><th>方法</th><th>画像の群</th>" + PROMPTS.map(function (p) { return "<th>" + p + "</th>"; }).join("") + "</tr></thead><tbody>" +
        METHODS.map(function (m) { return R[m[0]].w.map(function (row, g) { return "<tr><td>" + m[1] + "</td><td>" + GROUPS[g] + "</td>" + row.map(function (v) { return "<td class=num>" + (v * 100).toFixed(0) + "</td>"; }).join("") + "</tr>"; }).join(""); }).join("") + "</tbody>"
      : "<caption>合成データでの結果</caption><thead><tr><th>方法</th><th>正解率（%）</th><th>自信と正解率のずれの平均（ポイント）</th></tr></thead><tbody>" +
        METHODS.map(function (m) { return "<tr><td>" + m[1] + "</td><td class=num>" + R[m[0]].acc.toFixed(1) + "</td><td class=num>" + (R[m[0]].ece * 100).toFixed(1) + "</td></tr>"; }).join("") + "</tbody>";
    var f = function (k) { return METHODS.map(function (m) { return m[1] + " " + k(R[m[0]]); }).join("、"); };
    if (st.show === "acc") return "正解率：" + f(function (r) { return r.acc.toFixed(1) + "%"; }) + "。自信の値を信用できるかは、この図からは分からない";
    if (st.show === "rel") return "自信と正解率のずれの平均：" + f(function (r) { return (r.ece * 100).toFixed(1); }) + " ポイント";
    return st.M === 0 ? "検証用データがないと、3 つの方法の重みは全て均等になる" : st.own < 0.4 ? "画像の群を分けないと、MMB の重みもどの画像でも同じになる" : "重みが画像の群ごとに変わるのは MMB のみ";
  }

  function drawPaper(svg, table) {
    var m = METRIC[st.metric], v = T1[st.prompts][st.metric][st.samples];
    var y = dots(svg, ROWS.map(function (r, i) { return [r, v[i], i === 4, m[0]]; }), m[2], function (x, t) { return x.toFixed(t ? (st.metric === "ece" ? 2 : 1) : 3); }, m[0] + "：" + m[1]);
    svg.setAttribute("viewBox", "0 0 " + W + " " + y);
    table.innerHTML = "<caption>プロンプト " + st.prompts + " 種類・検証用データ " + st.samples + " 組での値、出典：論文の Table 1</caption><thead><tr><th>方法</th><th>ECE</th><th>MCE</th><th>AUC-PR</th></tr></thead><tbody>" +
      ROWS.map(function (r, i) { return "<tr><td>" + r + "</td>" + ["ece", "mce", "pr"].map(function (k) { return "<td class=num>" + T1[st.prompts][k][st.samples][i].toFixed(3) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody>";
    if (st.metric === "pr") return "AUC-PR：BPE " + v[3].toFixed(3) + "、MMB " + v[4].toFixed(3) + "。見分ける力の差は小さい";
    return (st.metric === "ece" ? "ECE" : "MCE") + "：BPE " + v[3].toFixed(3) + " → MMB " + v[4].toFixed(3) + "（" + Math.round((1 - v[4] / v[3]) * 100) + "% 減）";
  }

  function render() {
    NARROW = root.clientWidth < 460;
    W = NARROW ? 310 : 640;
    root.innerHTML = "";
    var c = document.createElement("div");
    c.className = "mm-controls";
    c.appendChild(seg("データ", [["syn", "合成データで試す"], ["paper", "論文の測定値"]], "view"));
    if (st.view === "syn") {
      c.appendChild(seg("見せ方", [["acc", "正解率のみ"], ["rel", "自信と正解率を比べる"], ["w", "プロンプトの重み"]], "show"));
      c.appendChild(seg("検証用データ（人の答え付き）", [[0, "0 組"], [10, "10 組"], [20, "20 組"], [50, "50 組"]], "M"));
      c.appendChild(seg("画像の群の分け方", [[0.9, "はっきり分ける"], [0.6, "ゆるく分ける"], [1 / 3, "分けない"]], "own"));
    } else {
      c.appendChild(seg("指標", [["ece", "ずれの平均"], ["mce", "ずれの最大"], ["pr", "見分ける力"]], "metric"));
      c.appendChild(seg("プロンプトの種類の数", [[5, "5"], [10, "10"], [20, "20"]], "prompts"));
      c.appendChild(seg("検証用データの組の数", [[5, "5"], [10, "10"], [20, "20"], [50, "50"]], "samples"));
    }
    root.appendChild(c);
    var head = document.createElement("div");
    head.className = "mm-head"; head.setAttribute("role", "status");
    root.appendChild(head);
    var svg = el("svg", { class: "mm-svg", role: "group", "aria-label": "方法ごとの結果のグラフ" }, root);
    var leg = document.createElement("div");
    leg.className = "mm-legend";
    root.appendChild(leg);
    var det = document.createElement("details");
    det.innerHTML = '<summary>表で見る</summary><div style="overflow-x:auto"><table></table></div>';
    root.appendChild(det);
    head.textContent = (st.view === "syn" ? drawSyn : drawPaper)(svg, det.querySelector("table"), leg);
  }
  render();
  window.addEventListener("resize", function () { if ((root.clientWidth < 460) !== NARROW) render(); });
})();
