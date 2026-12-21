// Demo for "Direct Visual Grounding by Directing Attention of Visual Tokens"
// (Esmaeilkhani & Latecki, arXiv:2511.12738).
// Part 1 (attention maps) uses a SYNTHETIC 16x16 image and a synthetic
// "before training" attention; only the construction of the target map
// P = Normalize(Smooth(1[target])) and the KL formula follow the paper.
// Part 2 (accuracy) copies Tables 1, 2 and 4 of the paper.
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var tip = document.getElementById("tooltip");
  var N = 16;

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, attrs) {
    var t = el("text", Object.assign({ x: x, y: y, style: "fill:var(--text-secondary);font-size:11px" }, attrs || {}), parent);
    t.textContent = s;
    return t;
  }
  function showTip(x, y, html) {
    tip.innerHTML = html;
    tip.style.left = x + 12 + "px";
    tip.style.top = y + 12 + "px";
    tip.style.opacity = "1";
  }
  function hideTip() { tip.style.opacity = "0"; }
  function seg(label, opts, cur, onPick) {
    var wrap = document.createElement("div");
    wrap.innerHTML = '<span class="dg-ctrl-label">' + label + "</span>";
    var g = document.createElement("div");
    g.className = "dg-tabs";
    opts.forEach(function (o) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "dg-tab";
      b.textContent = o.label;
      b.setAttribute("aria-pressed", String(o.key === cur));
      b.addEventListener("click", function () { onPick(o.key); });
      g.appendChild(b);
    });
    wrap.appendChild(g);
    return wrap;
  }

  // ---------- Part 1: attention maps (synthetic) ----------
  // Shapes in cell units (x = column, y = row), 0..16.
  var TASKS = {
    cross: {
      label: "線の交差を数える",
      q: "青と赤の線は何回交わるか",
      lines: [
        { pts: [[1, 3], [5, 13], [9, 3.5], [13, 13], [15, 6]], dash: "" },
        { pts: [[1, 10.5], [8, 6.5], [15, 9.5]], dash: "3 2" }
      ]
    },
    trace: {
      label: "線をたどる",
      q: "点 A と点 D はつながっているか",
      lines: [
        { pts: [[2.5, 2.5], [7, 5], [5, 10], [11, 13.5]], dash: "", path: true },
        { pts: [[13.5, 2.5], [9, 8], [2.5, 13.5]], dash: "3 2" }
      ],
      nodes: [["A", 2.5, 2.5], ["D", 11, 13.5], ["B", 13.5, 2.5], ["C", 2.5, 13.5]]
    },
    point: {
      label: "位置を指す",
      q: "赤い区画はどこか",
      square: [11, 4]
    }
  };

  function cellsOfSegment(a, b, set) {
    var steps = 200;
    for (var s = 0; s <= steps; s++) {
      var x = a[0] + (b[0] - a[0]) * s / steps, y = a[1] + (b[1] - a[1]) * s / steps;
      set[Math.min(N - 1, Math.floor(y)) * N + Math.min(N - 1, Math.floor(x))] = 1;
    }
  }
  function intersections(p, q) {
    var out = [];
    for (var i = 0; i < p.length - 1; i++) for (var j = 0; j < q.length - 1; j++) {
      var a = p[i], b = p[i + 1], c = q[j], d = q[j + 1];
      var den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
      if (Math.abs(den) < 1e-9) continue;
      var t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den;
      var u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    }
    return out;
  }
  // Target patches I_P (task-specific, as in Sec. 3 of the paper).
  function targetSet(task) {
    var T = TASKS[task], set = {};
    if (task === "cross") {
      intersections(T.lines[0].pts, T.lines[1].pts).forEach(function (p) {
        set[Math.floor(p[1]) * N + Math.floor(p[0])] = 1;
      });
    } else if (task === "trace") {
      var pts = T.lines[0].pts;
      for (var i = 0; i < pts.length - 1; i++) cellsOfSegment(pts[i], pts[i + 1], set);
    } else {
      set[T.square[1] * N + T.square[0]] = 1;
    }
    return set;
  }
  function normalize(v) {
    var s = v.reduce(function (a, b) { return a + b; }, 0);
    return v.map(function (x) { return x / s; });
  }
  // P(S) = Normalize(Smooth(1[I_P])), Gaussian smoothing on the patch grid.
  function targetMap(set, smooth) {
    var ind = [], i;
    for (i = 0; i < N * N; i++) ind.push(set[i] ? 1 : 0);
    if (!smooth) return normalize(ind);
    var sig = 0.8, out = new Array(N * N).fill(0);
    for (i = 0; i < N * N; i++) {
      if (!ind[i]) continue;
      var r0 = Math.floor(i / N), c0 = i % N;
      for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
        var d2 = (r - r0) * (r - r0) + (c - c0) * (c - c0);
        if (d2 <= 9) out[r * N + c] += Math.exp(-d2 / (2 * sig * sig));
      }
    }
    return normalize(out.map(function (x) { return Math.min(x, 1); }));
  }
  // Synthetic "untrained" attention: most mass on a few unrelated patches,
  // and less than average on the target patches (cf. Fig. 4: ratio < 1).
  function baseAttention(set) {
    var seed = 7, q = [];
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var i = 0; i < N * N; i++) q.push((0.4 + rnd()) * (set[i] ? 0.5 : 1));
    [0, 1, N - 1, 5 * N + 14, 14 * N + 8].forEach(function (k) { q[k] += 22; });
    return normalize(q);
  }

  var s1 = { task: "cross", t: 0, smooth: true, cursor: 0 };
  var root1 = document.getElementById("dg-map");

  function render1() {
    root1.innerHTML = "";
    var ctr = document.createElement("div");
    ctr.className = "dg-controls";
    ctr.appendChild(seg("課題", Object.keys(TASKS).map(function (k) { return { key: k, label: TASKS[k].label }; }), s1.task, function (k) { s1.task = k; render1(); }));
    ctr.appendChild(seg("正解の地図のぼかし", [{ key: true, label: "あり" }, { key: false, label: "なし" }], s1.smooth, function (k) { s1.smooth = k; render1(); }));
    var sl = document.createElement("div");
    sl.innerHTML = '<label class="dg-ctrl-label" for="dg-t">注意の損失（KLAL）による学習の度合い：<b id="dg-tv"></b></label>' +
      '<input id="dg-t" type="range" min="0" max="100" step="1" value="' + Math.round(s1.t * 100) + '" style="width:220px">';
    ctr.appendChild(sl);
    root1.appendChild(ctr);

    var T = TASKS[s1.task], set = targetSet(s1.task);
    var P = targetMap(set, s1.smooth), Q0 = baseAttention(set);

    var head = document.createElement("div");
    head.className = "dg-head";
    root1.appendChild(head);

    var C = 14, G = 40, X0 = 8, X1 = X0 + N * C + G, Y0 = 22, W = X1 + N * C + 8, H = Y0 + N * C + 8;
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, class: "dg-svg", tabindex: "0", role: "img",
      "aria-label": "左は注意の正解の地図、右はモデルの注意。矢印キーで区画を移動すると値を表示する" }, root1);
    txt(svg, X0, 14, "注意の正解の地図 P（目標）", { style: "fill:var(--text-primary);font-size:12px;font-weight:600" });
    txt(svg, X1, 14, "モデルの注意 Q（答えのトークンから）", { style: "fill:var(--text-primary);font-size:12px;font-weight:600" });

    var gP = el("g", {}, svg), gQ = el("g", {}, svg), cellsP = [], cellsQ = [];
    for (var i = 0; i < N * N; i++) {
      var r = Math.floor(i / N), c = i % N;
      el("rect", { x: X0 + c * C, y: Y0 + r * C, width: C, height: C, fill: "var(--surface-1)", stroke: "var(--gridline)", "stroke-width": 0.5 }, gP);
      el("rect", { x: X1 + c * C, y: Y0 + r * C, width: C, height: C, fill: "var(--surface-1)", stroke: "var(--gridline)", "stroke-width": 0.5 }, gQ);
      cellsP.push(el("rect", { x: X0 + c * C, y: Y0 + r * C, width: C, height: C, fill: "var(--seq-600)" }, gP));
      cellsQ.push(el("rect", { x: X1 + c * C, y: Y0 + r * C, width: C, height: C, fill: "var(--seq-600)" }, gQ));
    }
    // the (synthetic) image drawn over both maps
    [X0, X1].forEach(function (ox) {
      var g = el("g", { "pointer-events": "none" }, svg);
      (T.lines || []).forEach(function (ln) {
        el("polyline", { points: ln.pts.map(function (p) { return (ox + p[0] * C) + "," + (Y0 + p[1] * C); }).join(" "),
          fill: "none", stroke: "var(--text-primary)", "stroke-width": 1.6, "stroke-dasharray": ln.dash, "stroke-linejoin": "round" }, g);
      });
      (T.nodes || []).forEach(function (n) {
        el("circle", { cx: ox + n[1] * C, cy: Y0 + n[2] * C, r: 7, fill: "var(--surface-1)", stroke: "var(--text-primary)", "stroke-width": 1.2 }, g);
        txt(g, ox + n[1] * C, Y0 + n[2] * C + 4, n[0], { "text-anchor": "middle", style: "fill:var(--text-primary);font-size:10px;font-weight:700" });
      });
      if (T.square) el("rect", { x: ox + T.square[0] * C + 2, y: Y0 + T.square[1] * C + 2, width: C - 4, height: C - 4, fill: "none", stroke: "var(--series-8)", "stroke-width": 2 }, g);
      Object.keys(set).forEach(function (k) {
        var rr = Math.floor(k / N), cc = k % N;
        el("rect", { x: ox + cc * C, y: Y0 + rr * C, width: C, height: C, fill: "none", stroke: "var(--series-2)", "stroke-width": 1.4, "stroke-dasharray": "2 1.5" }, g);
      });
    });
    var cur = el("rect", { width: C, height: C, fill: "none", stroke: "var(--text-primary)", "stroke-width": 2, visibility: "hidden", "pointer-events": "none" }, svg);
    var cur2 = el("rect", { width: C, height: C, fill: "none", stroke: "var(--text-primary)", "stroke-width": 2, visibility: "hidden", "pointer-events": "none" }, svg);

    // ratio chart + KL
    var info = document.createElement("div");
    root1.appendChild(info);
    var RW = 480, rsvg = el("svg", { viewBox: "0 0 " + RW + " 58", class: "dg-svg", role: "img" }, info);
    var kl = document.createElement("p");
    kl.className = "dg-note";
    info.appendChild(kl);
    var table = document.createElement("details");
    root1.appendChild(table);

    var Q = [];
    function curQ() {
      Q = normalize(Q0.map(function (q, i) { return (1 - s1.t) * q + s1.t * P[i]; }));
    }
    function cellHtml(i) {
      return "行 " + (Math.floor(i / N) + 1) + "・列 " + (i % N + 1) + (set[i] ? "（対象の区画）" : "") +
        "<br>正解の地図 P：" + (P[i] * 100).toFixed(2) + "%<br>モデルの注意 Q：" + (Q[i] * 100).toFixed(2) + "%";
    }
    function update() {
      curQ();
      document.getElementById("dg-tv").textContent = Math.round(s1.t * 100) + "%";
      var vmax = Math.max(Math.max.apply(null, P), Math.max.apply(null, Q));
      for (var i = 0; i < N * N; i++) {
        cellsP[i].setAttribute("fill-opacity", (P[i] / vmax).toFixed(3));
        cellsQ[i].setAttribute("fill-opacity", (Q[i] / vmax).toFixed(3));
      }
      // Fig. 4 measure: mean attention on target patches / mean on all visual patches
      var keys = Object.keys(set), tm = 0;
      keys.forEach(function (k) { tm += Q[k]; });
      tm /= keys.length;
      var ratio = tm / (1 / (N * N));
      var D = 0;
      for (i = 0; i < N * N; i++) if (P[i] > 0) D += P[i] * Math.log(P[i] / Q[i]);
      var inT = keys.reduce(function (a, k) { return a + Q[k]; }, 0);

      head.textContent = "対象の区画への注意は、全区画の平均の " + ratio.toFixed(1) + " 倍" + (ratio < 1 ? "（平均より小さい）" : "（平均を上回る）");

      rsvg.innerHTML = "";
      var L = 150, R = 30, xmax = Math.max(8, Math.ceil(ratio)), sx = function (v) { return L + (RW - L - R) * v / xmax; };
      txt(rsvg, L - 8, 26, "対象の区画への注意", { "text-anchor": "end" });
      txt(rsvg, L - 8, 39, "÷ 全区画の平均", { "text-anchor": "end" });
      for (var v = 0; v <= xmax; v += 2) {
        el("line", { x1: sx(v), x2: sx(v), y1: 10, y2: 44, stroke: "var(--gridline)" }, rsvg);
        txt(rsvg, sx(v), 56, String(v), { "text-anchor": "middle", style: "fill:var(--text-muted);font-size:10px" });
      }
      el("rect", { x: L, y: 20, width: Math.max(1, sx(ratio) - L), height: 14, rx: 3, fill: "var(--series-2)" }, rsvg);
      el("line", { x1: sx(1), x2: sx(1), y1: 6, y2: 46, stroke: "var(--text-primary)", "stroke-width": 1.5, "stroke-dasharray": "3 2" }, rsvg);
      txt(rsvg, sx(1) + 4, 12, "1 倍＝平均と同じ", { style: "fill:var(--text-primary);font-size:10px" });
      txt(rsvg, Math.min(sx(ratio) + 5, RW - R - 30), 31, ratio.toFixed(1), { style: "fill:var(--text-primary);font-size:11px" });

      kl.innerHTML = "課題の質問：「" + T.q + "」。対象の区画は " + keys.length + " 個（全 " + (N * N) + " 区画）。" +
        "対象の区画に集まった注意の合計：" + (inT * 100).toFixed(1) + "%。" +
        "KL ダイバージェンス \\(D_{KL}(P\\|Q)\\)：" + D.toFixed(2) + "（0 に近いほど、モデルの注意が正解の地図に近い）。";
      if (window.renderMathInElement) window.renderMathInElement(kl, { delimiters: [{ left: "\\(", right: "\\)", display: false }] });

      var top = Q.map(function (q, i) { return i; }).sort(function (a, b) { return Q[b] - Q[a]; }).slice(0, 8);
      table.innerHTML = "<summary>表で見る（モデルの注意 Q が大きい 8 区画）</summary><table><thead><tr><th>区画（行・列）</th><th>対象の区画か</th><th class=num>P（%）</th><th class=num>Q（%）</th></tr></thead><tbody>" +
        top.map(function (i) {
          return "<tr><td>" + (Math.floor(i / N) + 1) + "・" + (i % N + 1) + "</td><td>" + (set[i] ? "はい" : "いいえ") + "</td><td class=num>" + (P[i] * 100).toFixed(2) + "</td><td class=num>" + (Q[i] * 100).toFixed(2) + "</td></tr>";
        }).join("") + "</tbody></table>";
    }
    function placeCursor(show) {
      var r = Math.floor(s1.cursor / N), c = s1.cursor % N;
      cur.setAttribute("x", X0 + c * C); cur.setAttribute("y", Y0 + r * C);
      cur2.setAttribute("x", X1 + c * C); cur2.setAttribute("y", Y0 + r * C);
      cur.setAttribute("visibility", show ? "visible" : "hidden");
      cur2.setAttribute("visibility", show ? "visible" : "hidden");
    }
    function cellAt(evt) {
      var pt = svg.createSVGPoint();
      pt.x = evt.clientX; pt.y = evt.clientY;
      var p = pt.matrixTransform(svg.getScreenCTM().inverse());
      var ox = p.x >= X1 ? X1 : X0, c = Math.floor((p.x - ox) / C), r = Math.floor((p.y - Y0) / C);
      return (c >= 0 && c < N && r >= 0 && r < N) ? r * N + c : -1;
    }
    svg.addEventListener("mousemove", function (e) {
      var i = cellAt(e);
      if (i < 0) { hideTip(); placeCursor(false); return; }
      s1.cursor = i; placeCursor(true); showTip(e.clientX, e.clientY, cellHtml(i));
    });
    svg.addEventListener("mouseleave", function () { hideTip(); placeCursor(false); });
    svg.addEventListener("keydown", function (e) {
      var r = Math.floor(s1.cursor / N), c = s1.cursor % N;
      if (e.key === "ArrowRight") c = Math.min(N - 1, c + 1);
      else if (e.key === "ArrowLeft") c = Math.max(0, c - 1);
      else if (e.key === "ArrowDown") r = Math.min(N - 1, r + 1);
      else if (e.key === "ArrowUp") r = Math.max(0, r - 1);
      else return;
      e.preventDefault();
      s1.cursor = r * N + c; placeCursor(true);
      var b = cur2.getBoundingClientRect();
      showTip(b.right, b.top, cellHtml(s1.cursor));
    });
    svg.addEventListener("blur", function () { hideTip(); placeCursor(false); });
    document.getElementById("dg-t").addEventListener("input", function (e) { s1.t = e.target.value / 100; update(); });
    update();
  }

  // ---------- Part 2: accuracy (paper Tables 1, 2, 4) ----------
  var COND = [
    { key: "base", label: "調整なし", color: "var(--text-muted)" },
    { key: "ntp", label: "NTP で調整", color: "var(--series-1)" },
    { key: "klal", label: "NTP＋KLAL で調整", color: "var(--series-2)" }
  ];
  var ACC = {
    qwen: { label: "Qwen2.5-VL-7B", rows: [
      ["線の交差を数える", 16.7, [47.62, 62.64, 70.23]],
      ["線をたどる", 50, [49.62, 53.82, 62.21]],
      ["位置を指す（格子）", 0.17, [6.12, 28.57, 44.90]],
      ["位置を指す（実写）", null, [16.79, 26.28, 35.77]],
      ["RefCOCO（val）", null, [90.05, 90.65, 91.45]]
    ] },
    llava: { label: "LLaVA-v1.5-7B", rows: [
      ["線の交差を数える", 16.7, [27.91, 49.11, 55.68]],
      ["線をたどる", 50, [50.00, 46.76, 53.52]],
      ["位置を指す（格子）", 0.17, [10.42, 20.41, 40.82]],
      ["位置を指す（実写）", null, [5.84, 9.49, 16.52]]
    ] }
  };
  var s2 = { model: "qwen", show: "all" };
  var root2 = document.getElementById("dg-acc");

  function render2() {
    root2.innerHTML = "";
    var ctr = document.createElement("div");
    ctr.className = "dg-controls";
    ctr.appendChild(seg("モデル", [{ key: "qwen", label: ACC.qwen.label }, { key: "llava", label: ACC.llava.label }], s2.model, function (k) { s2.model = k; render2(); }));
    ctr.appendChild(seg("見せ方", [{ key: "klal", label: "NTP＋KLAL の値のみ" }, { key: "all", label: "3 条件を同じ軸に並べる" }], s2.show, function (k) { s2.show = k; render2(); }));
    root2.appendChild(ctr);

    var head = document.createElement("div");
    head.className = "dg-head";
    head.textContent = s2.show === "all" ? "全ての課題で、NTP＋KLAL（橙）が NTP のみ（青）より右にある" : "値のみでは、注意の損失を加えた効果は読み取れない";
    root2.appendChild(head);

    var lg = document.createElement("div");
    lg.className = "dg-legend";
    (s2.show === "all" ? COND : COND.slice(2)).forEach(function (c) {
      lg.innerHTML += '<span><span class="dg-sw" style="background:' + c.color + '"></span>' + c.label + "</span>";
    });
    lg.innerHTML += '<span><span style="display:inline-block;width:2px;height:12px;background:var(--text-primary);margin-right:5px;vertical-align:-1px"></span>偶然に当たる正答率</span>';
    root2.appendChild(lg);

    // Draw at the container width so labels stay legible on phones.
    var W = Math.max(330, Math.min(640, root2.clientWidth || 640)), narrow = W < 500, FS = narrow ? 11 : 12;
    var rows = ACC[s2.model].rows, L = narrow ? 118 : 170, R = 14, ROW = 34, TOP = 10;
    var H = TOP + rows.length * ROW + 26, sx = function (v) { return L + (W - L - R) * v / 100; };
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, class: "dg-svg" }, root2);
    for (var v = 0; v <= 100; v += 20) {
      el("line", { x1: sx(v), x2: sx(v), y1: TOP, y2: H - 22, stroke: "var(--gridline)" }, svg);
      txt(svg, sx(v), H - 8, v + "%", { "text-anchor": "middle", style: "fill:var(--text-muted);font-size:11px" });
    }
    rows.forEach(function (row, k) {
      var y = TOP + k * ROW + ROW / 2, vals = row[2];
      txt(svg, L - 10, y + 4, row[0], { "text-anchor": "end", style: "fill:var(--text-primary);font-size:" + FS + "px" });
      if (row[1] != null) el("line", { x1: sx(row[1]), x2: sx(row[1]), y1: y - 10, y2: y + 10, stroke: "var(--text-primary)", "stroke-width": 2 }, svg);
      if (s2.show === "all") {
        el("line", { x1: sx(Math.min.apply(null, vals)), x2: sx(Math.max.apply(null, vals)), y1: y, y2: y, stroke: "var(--baseline)", "stroke-width": 2 }, svg);
      }
      COND.forEach(function (c, j) {
        if (s2.show !== "all" && j !== 2) return;
        el("circle", { cx: sx(vals[j]), cy: y, r: 6, fill: c.color, stroke: "var(--surface-1)", "stroke-width": 2 }, svg);
      });
      var html = "<b>" + row[0] + "</b>（" + ACC[s2.model].label + "）<br>" + COND.map(function (c, j) {
        return (s2.show === "all" || j === 2) ? c.label + "：" + vals[j].toFixed(2) + "%" : null;
      }).filter(Boolean).join("<br>") + (row[1] != null ? "<br>偶然に当たる正答率：" + row[1] + "%" : "");
      var hit = el("rect", { x: 0, y: y - ROW / 2, width: W, height: ROW, fill: "transparent", tabindex: "0", role: "img", "aria-label": html.replace(/<[^>]+>/g, " ") }, svg);
      hit.addEventListener("mousemove", function (e) { showTip(e.clientX, e.clientY, html); });
      hit.addEventListener("mouseleave", hideTip);
      hit.addEventListener("focus", function () { var b = hit.getBoundingClientRect(); showTip(b.left + b.width / 2, b.top, html); hit.style.outline = "2px solid var(--series-1)"; });
      hit.addEventListener("blur", function () { hideTip(); hit.style.outline = ""; });
    });

    var d = document.createElement("details");
    d.innerHTML = "<summary>表で見る（" + ACC[s2.model].label + " の正答率）</summary><table><thead><tr><th>課題</th>" +
      COND.map(function (c) { return "<th class=num>" + c.label + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) { return "<tr><td>" + r[0] + "</td>" + r[2].map(function (v) { return "<td class=num>" + v.toFixed(2) + "%</td>"; }).join("") + "</tr>"; }).join("") +
      "</tbody></table>";
    root2.appendChild(d);
  }

  if (root1) render1();
  if (root2) {
    render2();
    // site.js re-flows the page into two columns after load; redraw when the width settles.
    var lastW = root2.clientWidth;
    if (window.ResizeObserver) new ResizeObserver(function () {
      if (Math.abs(root2.clientWidth - lastW) > 20) { lastW = root2.clientWidth; render2(); }
    }).observe(root2);
  }
})();
