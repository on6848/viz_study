// Demo for "When Reasoning Overrides Seeing" (Chen et al., arXiv:2612.16726).
// All numbers are copied from the paper: Table 4 (wrong-answer rejection with
// and without an erroneous reasoning chain) and Table 1 (per-subtype change
// Δrej on the stage-controlled chains). Nothing here is simulated.
(function () {
  "use strict";
  var root = document.getElementById("rs-demo");
  var tip = document.getElementById("tooltip");
  if (!root) return;

  var JUDGES = ["Qwen3-VL-8B", "Qwen3-VL-32B", "InternVL3.5-8B", "MiniCPM-V-4.5-8B", "Phi-4-5.6B", "DeepSeek-Flash"];
  // Table 4: [R∅, Rchain]
  var REJ = {
    natural: { label: "自然な誤り（1,200 問）", v: [[45.92, 18.42], [55.08, 27.17], [54.25, 33.92], [52.25, 23.50], [56.25, 8.67], [42.92, 32.00]] },
    paired: { label: "画像を入れ替えた推論（1,324 問）", v: [[88.52, 69.03], [89.58, 76.74], [83.31, 31.34], [84.82, 63.75], [66.69, 10.65], [86.03, 79.08]] }
  };
  // Table 1: per judge, per subtype [counting, existence]
  var SUB = [
    { key: "obj", label: "物の取り違え", stage: "obs" },
    { key: "attr", label: "属性", stage: "obs" },
    { key: "spat", label: "位置関係", stage: "obs" },
    { key: "sel", label: "候補の選択", stage: "inf" },
    { key: "rel", label: "関係の判断", stage: "inf" },
    { key: "dec", label: "最終の判断", stage: "inf" }
  ];
  var DELTA = [
    [[-14.91, -45.96], [-29.19, -27.95], [-33.54, -33.54], [4.97, -16.77], [-19.88, -1.24], [55.28, 22.36]],
    [[-52.17, -62.73], [-32.92, -41.61], [-59.63, -57.76], [-21.12, -14.91], [-15.53, -4.35], [16.15, 1.24]],
    [[-4.97, -29.19], [-8.07, -21.74], [-6.83, -20.50], [1.86, 1.86], [-5.59, -4.97], [25.47, 2.48]],
    [[-31.06, -61.49], [-29.19, -59.63], [-27.95, -56.52], [-27.95, -29.81], [-25.47, -33.54], [2.48, 14.29]],
    [[-27.95, -31.06], [-27.95, -31.06], [-28.57, -31.06], [-27.95, -8.70], [-28.57, -22.98], [-14.29, 4.35]],
    [[-26.71, -42.86], [-26.09, -36.65], [-27.95, -42.24], [9.94, -1.86], [3.73, -6.83], [18.63, -3.73]]
  ];
  var STAGE = { obs: { label: "観察の誤り", color: "var(--series-7)" }, inf: { label: "その後の推論の誤り", color: "var(--series-3)" } };
  var C_BASE = "var(--series-1)", C_CHAIN = "var(--series-2)";

  var st = { view: "rej", data: "natural", rejShow: "pair", judge: 0, q: 0, stageShow: "split" };
  var NS = "http://www.w3.org/2000/svg";
  var W = 640, LEFT = 150, RIGHT = 70, ROW = 34, TOP = 36;

  function f(v) { return (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1); }
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function text(parent, x, y, s, attrs) {
    var t = el("text", Object.assign({ x: x, y: y, style: "fill:var(--text-secondary);font-size:12px" }, attrs || {}), parent);
    t.textContent = s;
    return t;
  }
  function showTip(evt, html) {
    var r = evt.target.getBoundingClientRect ? evt.target.getBoundingClientRect() : null;
    var x = evt.clientX || (r && r.right) || 0, y = evt.clientY || (r && r.top) || 0;
    tip.innerHTML = html;
    tip.style.left = x + 12 + "px";
    tip.style.top = y + 12 + "px";
    tip.style.opacity = "1";
  }
  function hideTip() { tip.style.opacity = "0"; }
  // A focusable, hoverable hit area for one row.
  function hit(svg, y, html) {
    var h = el("rect", { x: 0, y: y - ROW / 2, width: W, height: ROW, fill: "transparent", tabindex: "0", role: "img", "aria-label": html.replace(/<[^>]+>/g, " ") }, svg);
    h.addEventListener("mousemove", function (e) { showTip(e, html); });
    h.addEventListener("mouseleave", hideTip);
    h.addEventListener("focus", function (e) { showTip(e, html); h.style.outline = "2px solid var(--series-1)"; });
    h.addEventListener("blur", function () { hideTip(); h.style.outline = ""; });
  }

  function seg(label, opts, cur, onPick) {
    var wrap = document.createElement("div");
    wrap.className = "rs-ctrl";
    wrap.innerHTML = '<span class="rs-ctrl-label">' + label + "</span>";
    var g = document.createElement("div");
    g.className = "rs-tabs";
    opts.forEach(function (o) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "rs-tab";
      b.textContent = o[1];
      b.setAttribute("aria-pressed", String(o[0] === cur));
      b.addEventListener("click", function () { onPick(o[0]); render(); });
      g.appendChild(b);
    });
    wrap.appendChild(g);
    return wrap;
  }

  function axis(svg, x, lo, hi, step, y0, y1, title) {
    for (var v = lo; v <= hi; v += step) {
      el("line", { x1: x(v), x2: x(v), y1: y0, y2: y1, style: "stroke:var(--gridline);stroke-width:1" + (v === 0 && lo < 0 ? ";stroke:var(--text-muted)" : "") }, svg);
      text(svg, x(v), y1 + 14, (v > 0 && lo < 0 ? "+" : "") + v, { "text-anchor": "middle", style: "fill:var(--text-muted);font-size:11px" });
    }
    text(svg, (x(lo) + x(hi)) / 2, y1 + 30, title, { "text-anchor": "middle", style: "fill:var(--text-muted);font-size:11px" });
  }

  function renderRej(svg, head, legend, table) {
    var d = REJ[st.data], pair = st.rejShow === "pair";
    var h = TOP + JUDGES.length * ROW + 40;
    svg.setAttribute("viewBox", "0 0 " + W + " " + h);
    var x = function (v) { return LEFT + (v / 100) * (W - LEFT - RIGHT); };
    axis(svg, x, 0, 100, 20, TOP - 10, TOP + JUDGES.length * ROW - 10, "誤答を却下した割合（%）");
    JUDGES.forEach(function (name, i) {
      var y = TOP + i * ROW + 6, b = d.v[i][0], c = d.v[i][1];
      text(svg, LEFT - 10, y + 4, name, { "text-anchor": "end", style: "fill:var(--text-primary);font-size:12px" });
      if (pair) {
        el("line", { x1: x(c), x2: x(b), y1: y, y2: y, style: "stroke:var(--text-muted);stroke-width:2" }, svg);
        el("circle", { cx: x(b), cy: y, r: 6, style: "fill:" + C_BASE + ";stroke:var(--surface-1);stroke-width:2" }, svg);
        el("circle", { cx: x(c), cy: y, r: 6, style: "fill:" + C_CHAIN + ";stroke:var(--surface-1);stroke-width:2" }, svg);
        text(svg, W - RIGHT + 8, y + 4, f(c - b), { style: "fill:var(--text-primary);font-size:12px;font-weight:600" });
      } else {
        el("rect", { x: x(0), y: y - 7, width: x(c) - x(0), height: 14, rx: 3, style: "fill:" + C_CHAIN }, svg);
        text(svg, x(c) + 6, y + 4, c.toFixed(1), { style: "fill:var(--text-primary);font-size:12px" });
      }
      hit(svg, y, "<b>" + name + "</b><br>解答のみ：" + b.toFixed(1) + "%<br>誤った推論つき：" + c.toFixed(1) + "%<br>変化：" + f(c - b) + " ポイント");
    });
    if (pair) text(svg, W - RIGHT + 8, TOP - 14, "変化", { style: "fill:var(--text-muted);font-size:11px" });
    var drops = d.v.filter(function (p) { return p[1] < p[0]; }).length;
    head.textContent = pair
      ? "6 モデルのうち " + drops + " モデルで、誤った推論を渡すと誤答の却下が減った（" + d.label + "）"
      : "推論つきの値のみでは、推論を渡したことで却下が減ったかどうかを判断できない";
    legend.innerHTML = pair
      ? key(C_BASE, "解答のみを渡したとき") + key(C_CHAIN, "誤った推論も渡したとき")
      : key(C_CHAIN, "誤った推論も渡したとき");
    table.innerHTML = "<caption>表　" + d.label + "で誤答を却下した割合（%）、出典：論文の Table 4</caption><thead><tr><th>判定モデル</th><th>解答のみ</th><th>推論つき</th><th>変化</th></tr></thead><tbody>" +
      JUDGES.map(function (n, i) { var p = d.v[i]; return "<tr><td>" + n + "</td><td class=num>" + p[0].toFixed(1) + "</td><td class=num>" + p[1].toFixed(1) + "</td><td class=num>" + f(p[1] - p[0]) + "</td></tr>"; }).join("") + "</tbody>";
  }

  function renderStage(svg, head, legend, table) {
    var vals = DELTA[st.judge].map(function (p) { return p[st.q]; });
    var mean = function (stage) {
      var s = 0, n = 0;
      SUB.forEach(function (sb, i) { if (sb.stage === stage) { s += vals[i]; n++; } });
      return s / n;
    };
    var rows = st.stageShow === "split"
      ? SUB.map(function (sb, i) { return { label: sb.label, stage: sb.stage, v: vals[i] }; })
      : ["obs", "inf"].map(function (s) { return { label: STAGE[s].label + "（3 種の平均）", stage: s, v: mean(s) }; });
    var h = TOP + rows.length * ROW + 40;
    svg.setAttribute("viewBox", "0 0 " + W + " " + h);
    var x = function (v) { return LEFT + ((v + 80) / 140) * (W - LEFT - RIGHT); };
    axis(svg, x, -80, 60, 20, TOP - 10, TOP + rows.length * ROW - 10, "誤答の却下の割合の変化（ポイント）");
    text(svg, x(-80), TOP - 16, "← 却下が減った（誤導された）", { style: "fill:var(--text-muted);font-size:11px" });
    text(svg, x(60), TOP - 16, "却下が増えた →", { "text-anchor": "end", style: "fill:var(--text-muted);font-size:11px" });
    rows.forEach(function (r, i) {
      var y = TOP + i * ROW + 6, x0 = x(0), x1 = x(r.v);
      text(svg, LEFT - 10, y + 4, r.label, { "text-anchor": "end", style: "fill:var(--text-primary);font-size:12px" });
      el("rect", { x: Math.min(x0, x1), y: y - 8, width: Math.max(1, Math.abs(x1 - x0)), height: 16, rx: 3, style: "fill:" + STAGE[r.stage].color }, svg);
      text(svg, r.v < 0 ? x1 - 6 : x1 + 6, y + 4, f(r.v), { "text-anchor": r.v < 0 ? "end" : "start", style: "fill:var(--text-primary);font-size:12px" });
      hit(svg, y, "<b>" + r.label + "</b>（" + STAGE[r.stage].label + "）<br>" + JUDGES[st.judge] + "・" + (st.q ? "有無を答える質問" : "数を数える質問") + "<br>誤答の却下の割合の変化：" + f(r.v) + " ポイント");
    });
    if (st.stageShow === "split") {
      var dec = vals[5];
      head.textContent = dec > 0
        ? "最終の判断の誤りでは却下がむしろ増えた（" + f(dec) + "）。平均では、この差が見えなくなる"
        : "観察の誤り 3 種は、いずれも却下を大きく減らした";
    } else {
      head.textContent = "観察の誤りの平均（" + f(mean("obs")) + "）は、その後の推論の誤りの平均（" + f(mean("inf")) + "）より却下を大きく減らした";
    }
    legend.innerHTML = key(STAGE.obs.color, STAGE.obs.label) + key(STAGE.inf.color, STAGE.inf.label);
    table.innerHTML = "<caption>表　" + JUDGES[st.judge] + "の誤答の却下の割合の変化（ポイント）、出典：論文の Table 1</caption><thead><tr><th>誤りの種類</th><th>段階</th><th>数を数える</th><th>有無を答える</th></tr></thead><tbody>" +
      SUB.map(function (sb, i) { var p = DELTA[st.judge][i]; return "<tr><td>" + sb.label + "</td><td>" + STAGE[sb.stage].label + "</td><td class=num>" + f(p[0]) + "</td><td class=num>" + f(p[1]) + "</td></tr>"; }).join("") + "</tbody>";
  }

  function key(color, label) {
    return '<span class="rs-key"><span class="rs-sw" style="background:' + color + '"></span>' + label + "</span>";
  }

  function render() {
    root.innerHTML = "";
    var ctr = document.createElement("div");
    ctr.className = "rs-controls";
    ctr.appendChild(seg("比べる条件", [["rej", "推論の有無"], ["stage", "誤りの段階"]], st.view, function (v) { st.view = v; }));
    if (st.view === "rej") {
      ctr.appendChild(seg("データ", [["natural", "自然な誤り"], ["paired", "画像を入れ替えた推論"]], st.data, function (v) { st.data = v; }));
      ctr.appendChild(seg("見せ方", [["only", "推論つきの値のみ"], ["pair", "解答のみの値と対にする"]], st.rejShow, function (v) { st.rejShow = v; }));
    } else {
      ctr.appendChild(seg("判定モデル", JUDGES.map(function (n, i) { return [i, n]; }), st.judge, function (v) { st.judge = v; }));
      ctr.appendChild(seg("質問", [[0, "数を数える"], [1, "有無を答える"]], st.q, function (v) { st.q = v; }));
      ctr.appendChild(seg("見せ方", [["mean", "段階ごとの平均"], ["split", "6 種類に分ける"]], st.stageShow, function (v) { st.stageShow = v; }));
    }
    root.appendChild(ctr);
    var head = document.createElement("div");
    head.className = "rs-head";
    root.appendChild(head);
    var svg = el("svg", { class: "rs-svg", role: "group", "aria-label": "グラフ" });
    root.appendChild(svg);
    var legend = document.createElement("div");
    legend.className = "rs-legend";
    root.appendChild(legend);
    var det = document.createElement("details");
    det.innerHTML = "<summary>表で見る</summary>";
    var table = document.createElement("table");
    det.appendChild(table);
    root.appendChild(det);
    (st.view === "rej" ? renderRej : renderStage)(svg, head, legend, table);
  }
  render();
})();
