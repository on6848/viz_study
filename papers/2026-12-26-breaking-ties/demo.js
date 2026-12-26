// Demo for "Breaking Ties for Free" (Thai & Le, arXiv:2612.31920).
// "paper" pool: the four images of Figure 1 (P(Yes) and detector verdicts as printed).
// Other pools are synthetic. RESULTS: Table II and Section III-B of the paper.
(function () {
  "use strict";
  var root = document.getElementById("bt-demo");
  var tip = document.getElementById("tooltip");
  if (!root) return;

  // Each image: [P(Yes) in %, 1 if the detector accepts it]
  var POOLS = {
    paper: { name: "論文の例（4 枚）", d: [[100, 1], [98.2, 1], [67.9, 0], [1.4, 0]] },
    mid: { name: "合成①：「はい」が 16 枚中 9 枚", d: [[90, 0], [30, 0], [99.9, 1], [4, 0], [66, 1], [97, 0], [41, 1], [74, 1], [15, 0], [55, 0], [99, 1], [8, 0], [94, 1], [22, 0], [83, 0], [1, 0]] },
    many: { name: "合成②：「はい」が 16 枚中 14 枚", d: [[86, 0], [99.5, 1], [35, 0], [97, 0], [66, 1], [99.9, 1], [74, 0], [93, 0], [99, 1], [12, 0], [98, 0], [90, 1], [56, 0], [99.8, 0], [81, 0], [95, 1]] },
    miss: { name: "合成③：確率が外れる場合", d: [[84, 1], [20, 0], [99.9, 0], [6, 0], [97, 1], [58, 0], [42, 1], [2, 0], [91, 0], [28, 0], [95, 1], [11, 0], [99, 0], [35, 0], [70, 1], [3, 0]] }
  };
  // Accuracy at N = 4 (%), and judge calls per image.
  var RESULTS = [
    ["Qwen3-VL-8B", [["無作為に選ぶ", 58.4, "0 回"], ["答えの文字で選ぶ", 66.6, "1 回"], ["確率で選ぶ", 69.8, "1 回"], ["要素ごとの確率で選ぶ", 70.5, "2.44 回"], ["正解を知る者が選ぶ", 78.1, "―"]]],
    ["Gemma-3-12B", [["無作為に選ぶ", 58.4, "0 回"], ["答えの文字で選ぶ", 64.3, "1 回"], ["確率で選ぶ", 68.2, "1 回"], ["要素ごとの確率で選ぶ", 68.8, "2.44 回"], ["正解を知る者が選ぶ", 78.1, "―"]]]
  ];
  var LABEL = { parsed: "答えの文字で選ぶ", prob: "「はい」の確率で選ぶ" };

  function score(mode, im) { return mode === "parsed" ? +(im[0] > 50) : im[0]; }
  function choose(n, k) { var r = 1; for (var i = 0; i < k; i++) r = r * (n - i) / (i + 1); return k > n ? 0 : r; }
  // Exact chance that the kept image is correct, averaged over all n-subsets; ties share the pick equally.
  function expected(pool, n, key) {
    var groups = {}, below = 0, sum = 0;
    pool.forEach(function (im) { var g = groups[key(im)] = groups[key(im)] || [0, 0]; g[0]++; g[1] += im[1]; });
    Object.keys(groups).map(Number).sort(function (a, b) { return a - b; }).forEach(function (k) {
      var g = groups[k];
      sum += (choose(below + g[0], n) - choose(below, n)) * g[1] / g[0];
      below += g[0];
    });
    return sum / choose(pool.length, n);
  }

  var st = { view: "one", pool: "paper", n: 4, show: "parsed", axis: "full", seed: 343 };
  var NS = "http://www.w3.org/2000/svg", HI = "var(--series-1)", BASE = "var(--text-muted)", W, NARROW;

  function draw() { // indices of the n drawn images
    var idx = POOLS[st.pool].d.map(function (_, i) { return i; });
    if (st.pool === "paper") return idx;
    var s = st.seed * 7919 + 17;
    for (var i = idx.length - 1; i > 0; i--) {
      s = (s * 16807) % 2147483647;
      var j = s % (i + 1), t = idx[i]; idx[i] = idx[j]; idx[j] = t;
    }
    return idx.slice(0, st.n).sort(function (a, b) { return a - b; });
  }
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
  function seg(label, opts, cur, pick) {
    var w = document.createElement("div");
    w.innerHTML = '<span class="bt-ctrl-label">' + label + '</span><div class="bt-tabs" role="group" aria-label="' + label + '"></div>';
    opts.forEach(function (o, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "bt-tab"; b.textContent = o[1];
      if (cur != null) b.setAttribute("aria-pressed", String(o[0] === cur));
      b.addEventListener("click", function () {
        pick(o[0]); hideTip(); render();
        var again = root.querySelector('[aria-label="' + label + '"]'); // keep keyboard focus after redraw
        if (again && again.children[i]) again.children[i].focus();
      });
      w.lastChild.appendChild(b);
    });
    return w;
  }

  // Bars for the drawn images under one read-out.
  function panel(svg, mode, x0, x1, ids) {
    var pool = POOLS[st.pool].d, top = Math.max.apply(null, ids.map(function (i) { return score(mode, pool[i]); }));
    var win = ids.filter(function (i) { return score(mode, pool[i]) === top; });
    var bx = x0 + 52, side = NARROW && st.show === "both", bw = x1 - bx - (side ? 40 : 112), y0 = 44;
    text(svg, x0, 16, LABEL[mode], { w: 700, s: side ? 11.5 : 13 });
    ids.forEach(function (i, r) {
      var y = y0 + r * 26, im = pool[i], on = win.indexOf(i) >= 0, v = mode === "parsed" ? (im[0] > 50 ? 100 : 0) : im[0];
      text(svg, x0, y + 4, "C" + (i + 1), { w: on ? 700 : 400 });
      text(svg, x0 + 32, y + 4, im[1] ? "✓" : "×", { w: 700, c: im[1] ? "primary" : "muted" });
      el("rect", { x: bx, y: y - 7, width: bw, height: 14, rx: 3, style: "fill:none;stroke:var(--gridline)" }, svg);
      if (v) el("rect", { x: bx, y: y - 7, width: Math.max(2, bw * v / 100), height: 14, rx: 3, style: "fill:" + (on ? HI : BASE) + ";opacity:" + (on ? 1 : 0.45) }, svg);
      var val = mode === "parsed" ? (im[0] > 50 ? "はい" : "いいえ") : im[0].toFixed(1) + (side ? "" : "%");
      text(svg, bx + bw + 6, y + 4, val, { s: 11.5, w: on ? 700 : 400 });
      if (on && !side) text(svg, x1, y + 4, win.length > 1 ? "同点" : "選ぶ", { a: "end", s: 11.5, w: 700 });
      hit(svg, x0 - 4, y - 13, x1 - x0 + 4, 26, "<b>C" + (i + 1) + "</b>（検出器の判定：" + (im[1] ? "お題どおり" : "お題と違う") + "）<br>「はい」の確率：" + im[0].toFixed(1) + "%<br>答えの文字：" + (im[0] > 50 ? "はい" : "いいえ") + "<br>残る確率：" + (on ? "1/" + win.length : "0"));
    });
    if (mode === "prob") {
      var yb = y0 + ids.length * 26 - 10;
      el("line", { x1: bx + bw / 2, x2: bx + bw / 2, y1: y0 - 13, y2: yb, style: "stroke:var(--text-primary);stroke-width:1;stroke-dasharray:3 3" }, svg);
      text(svg, bx + bw / 2, yb + 13, "50%", { a: "middle", s: 10.5, c: "secondary" });
    }
    return { win: win, rate: win.reduce(function (a, i) { return a + pool[i][1]; }, 0) / win.length };
  }

  // Rows of dots on one shared accuracy axis. Returns the bottom y.
  function dots(svg, y, title, rows, lo, hi) {
    var x0 = NARROW ? 16 : 176, x1 = W - (NARROW ? 46 : 60), H = NARROW ? 38 : 26;
    var x = function (v) { return x0 + (v - lo) / (hi - lo) * (x1 - x0); };
    text(svg, 0, y + 12, title, { w: 700, s: NARROW ? 12 : 13 });
    var top = y + 24, bot = top + rows.length * H;
    for (var k = 0; k <= 5; k++) {
      var t = lo + (hi - lo) * k / 5;
      el("line", { x1: x(t), x2: x(t), y1: top, y2: bot, style: "stroke:var(--gridline)" }, svg);
      text(svg, x(t), bot + 14, t + "%", { a: "middle", s: 10.5, c: "muted" });
    }
    rows.forEach(function (r, i) {
      var cy = top + i * H + (NARROW ? 26 : 13), c = r[0].indexOf("確率で選ぶ") === 0 ? HI : BASE;
      text(svg, NARROW ? 0 : x0 - 14, NARROW ? cy - 11 : cy + 4, r[0], { a: NARROW ? "start" : "end", w: c === HI ? 700 : 400 });
      el("line", { x1: x(lo), x2: x(r[1]), y1: cy, y2: cy, style: "stroke:" + c + ";stroke-width:2;opacity:.5" }, svg);
      el("circle", { cx: x(r[1]), cy: cy, r: 5, style: "fill:" + c + ";stroke:var(--surface-1);stroke-width:2" }, svg);
      text(svg, x(r[1]) + 9, cy + 4, r[1].toFixed(1) + "%", { s: 11.5, w: c === HI ? 700 : 400 });
      hit(svg, 1, top + i * H, W - 2, H, "<b>" + r[0] + "</b><br>正しい画像が残る割合：" + r[1].toFixed(1) + "%" + (r[2] ? "<br>画像 1 枚当たりの判定の回数：" + r[2] : ""));
    });
    return bot + 24;
  }

  function drawOne(svg, table) {
    var pool = POOLS[st.pool].d, ids = draw(), n = ids.length, modes = st.show === "both" ? ["parsed", "prob"] : [st.show];
    var gap = NARROW ? 14 : 28, pw = (W - gap * (modes.length - 1)) / modes.length, res = {};
    modes.forEach(function (m, i) { res[m] = panel(svg, m, i * (pw + gap) + 5, i * (pw + gap) + pw, ids); });
    var y = 44 + n * 26 + 22;
    var rows = [["無作為に選ぶ", expected(pool, n, function () { return 0; }) * 100]];
    modes.forEach(function (m) { rows.push([m === "parsed" ? "答えの文字で選ぶ" : "確率で選ぶ", expected(pool, n, function (im) { return score(m, im); }) * 100]); });
    rows.push(["正解を知る者が選ぶ", expected(pool, n, function (im) { return im[1]; }) * 100]);
    y = dots(svg, y, st.pool === "paper" ? "正しい画像が残る割合" : NARROW ? "全ての選び方で平均した正解の割合" : "16 枚から " + n + " 枚を取る全ての組み合わせで平均した、正しい画像が残る割合", rows, 0, 100);
    svg.setAttribute("viewBox", "0 0 " + W + " " + y);
    table.innerHTML = "<caption>候補の " + n + " 枚</caption><thead><tr><th>画像</th><th>「はい」の確率（%）</th><th>答えの文字</th><th>検出器の判定</th></tr></thead><tbody>" +
      ids.map(function (i) { return "<tr><td>C" + (i + 1) + "</td><td class=num>" + pool[i][0].toFixed(1) + "</td><td>" + (pool[i][0] > 50 ? "はい" : "いいえ") + "</td><td>" + (pool[i][1] ? "お題どおり" : "お題と違う") + "</td></tr>"; }).join("") + "</tbody>";
    return modes.map(function (m) {
      var r = res[m];
      if (m === "prob") return "確率：C" + (r.win[0] + 1) + " に決まり、" + (r.rate ? "お題どおりの画像が残る" : "お題と違う画像が残る");
      return r.win.length > 1 ? "文字：" + r.win.length + " 枚が同点。無作為に選ぶと、お題どおりの画像が残る確率は " + Math.round(r.rate * 100) + "%" : "文字：同点がなく、C" + (r.win[0] + 1) + " に決まる";
    }).join(" ／ ");
  }

  function drawAll(svg, table) {
    var full = st.axis === "full", y = 0;
    RESULTS.forEach(function (r) { y = dots(svg, y, "判定役：" + r[0], r[1], full ? 0 : 55, full ? 100 : 80) + 12; });
    svg.setAttribute("viewBox", "0 0 " + W + " " + y);
    table.innerHTML = "<caption>4 枚から 1 枚を選んだときの正解の割合（%）、出典：論文の Table II と III-B 節</caption><thead><tr><th>選び方</th><th>判定の回数</th><th>Qwen3-VL-8B</th><th>Gemma-3-12B</th></tr></thead><tbody>" +
      RESULTS[0][1].map(function (r, i) { return "<tr><td>" + r[0] + "</td><td class=num>" + r[2] + "</td><td class=num>" + r[1].toFixed(1) + "</td><td class=num>" + RESULTS[1][1][i][1].toFixed(1) + "</td></tr>"; }).join("") + "</tbody>";
    return "文字から確率に替えた差は 3.2 ポイント（Qwen3-VL-8B）と 4.0 ポイント（Gemma-3-12B）" + (full ? "" : "。横軸が 55% から始まるため、差が大きく見える");
  }

  function render() {
    NARROW = root.clientWidth < 460;
    W = NARROW ? 310 : 640;
    root.innerHTML = "";
    var c = document.createElement("div"), id = function (k) { return function (v) { st[k] = v; }; };
    c.className = "bt-controls";
    c.appendChild(seg("調べる対象", [["one", "1 つのお題"], ["all", "400 のお題の平均"]], st.view, id("view")));
    if (st.view === "one") {
      c.appendChild(seg("候補の画像", Object.keys(POOLS).map(function (k) { return [k, POOLS[k].name]; }), st.pool, id("pool")));
      c.appendChild(seg("選び方", [["parsed", "答えの文字"], ["prob", "「はい」の確率"], ["both", "並べて比べる"]], st.show, id("show")));
      if (st.pool !== "paper") {
        c.appendChild(seg("候補の枚数", [[2, "2 枚"], [4, "4 枚"], [8, "8 枚"], [16, "16 枚"]], st.n, id("n")));
        if (st.n < 16) c.appendChild(seg("候補の取り直し", [[0, "別の " + st.n + " 枚にする"]], null, function () { st.seed++; }));
      }
    } else c.appendChild(seg("横軸の範囲", [["full", "0〜100%"], ["zoom", "55〜80%"]], st.axis, id("axis")));
    root.appendChild(c);
    var head = document.createElement("div");
    head.className = "bt-head";
    head.setAttribute("role", "status");
    root.appendChild(head);
    var svg = el("svg", { class: "bt-svg", role: "group", "aria-label": "選び方ごとの結果のグラフ" }, root);
    if (st.view === "one") {
      var leg = document.createElement("div");
      leg.className = "bt-legend";
      leg.innerHTML = '<span><i style="background:' + HI + '"></i>最も高い点の画像</span><span><i style="background:' + BASE + ';opacity:.45"></i>そのほか</span><span>✓ 検出器の判定がお題どおり</span><span>× お題と違う</span>';
      root.appendChild(leg);
    }
    var det = document.createElement("details");
    det.innerHTML = '<summary>表で見る</summary><div style="overflow-x:auto"><table></table></div>';
    root.appendChild(det);
    head.textContent = (st.view === "one" ? drawOne : drawAll)(svg, det.querySelector("table"));
  }
  render();
  window.addEventListener("resize", function () { if ((root.clientWidth < 460) !== NARROW) render(); });
})();
