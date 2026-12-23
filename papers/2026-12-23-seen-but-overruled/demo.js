// Demo for "Seen but Overruled" (Hou et al., arXiv:2612.03224).
// one:    the four scores of the paper's Figure 1 (LLaVA-OneVision-7B). Differences are computed from them.
// split:  synthetic; the reader sets C and B in Eq. (1) with m = 3, A = 0.
// judges: Table S12 (margin > 0 columns).  fix: Figure 4a / Table S17.
(function () {
  "use strict";
  var root = document.getElementById("so-demo");
  var tip = document.getElementById("tooltip");
  if (!root) return;

  var C1 = "var(--series-1)", C2 = "var(--series-2)", GR = "var(--text-muted)";
  // [s00, s01, s10, s11]: image 1 x sentence 1, image 1 x sentence 2, image 2 x sentence 1, image 2 x sentence 2
  var STAGE = [
    { name: "判定の点数", s: [3.77, 3.81, 3.56, 3.79] },
    { name: "内部の読み取り", s: [3.10, 2.40, 1.51, 3.38] },
    { name: "2 つを合わせた点数", s: [3.66, 3.58, 3.11, 3.73] }
  ];
  // [name, verdict, read-out], Quad accuracy in %, both counted at margin > 0
  var JUDGE = [
    ["Qwen2.5-VL-32B", 65.0, 71.1], ["PJ-Qwen3-8B", 60.1, 73.0], ["InternVL3.5-8B", 59.9, 68.3],
    ["Qwen3-VL-8B-Thinking", 57.1, 73.7], ["Qwen2.5-VL-7B", 53.0, 68.0], ["PJ-Flex-7B", 51.7, 67.1],
    ["Flex-VL-7B", 50.9, 67.2], ["Gemma-3-12B", 48.2, 67.6], ["LLaVA-Critic-7B", 44.9, 61.3],
    ["LLaVA-OV-7B", 26.3, 67.2], ["Idefics3-8B", 24.7, 56.3]
  ];
  var SIX = ["Qwen2.5-VL-7B", "LLaVA-OV-7B", "InternVL3.5-8B", "Gemma-3-12B", "Flex-VL-7B", "Qwen3-VL-8B-Thinking"], T = 5;
  var FIX = [
    ["もっと見させる", "指示文の工夫", [2.2, 3.8, -1.2, 1.4, -0.3, -1.0]],
    ["もっと見させる", "注意・入力の調整", [0.1, -0.6, 0.0, 4.0, 0.5, 0.3]],
    ["信号を強める", "一定のベクトルを足す", [-0.1, 0.3, 0.1, 2.1, 0.3, 12.0]],
    ["信号を強める", "10 個のヘッドの増幅", [-0.1, 2.2, -1.3, 0.6, 1.1, 16.7]],
    ["信号を強める", "平均差による書き戻し", [1.7, 6.1, 1.9, 4.7, 2.0, 14.2]],
    ["点数を補正する", "画像なしの点数を引く", [2.6, 5.3, 2.5, 0.0, -0.2, null]],
    ["内部を読み直す", "白色化した書き戻し", [8.9, 27.1, 6.3, 15.2, 8.0, 20.2]],
    ["内部を読み直す", "読み取り＋判定の点数", [8.3, 29.1, 5.5, 24.9, 12.3, 26.7]],
    ["内部を読み直す", "読み取りのみ", [14.5, 41.5, 9.4, 31.5, 18.6, 29.5]],
    ["学習し直す", "LoReFT", [8.2, 40.1, 6.1, 11.9, 11.0, 22.5]],
    ["学習し直す", "強化学習による補正", [null, null, null, null, -1.8, -2.1]],
    ["学習し直す", "判定役としての学習", [null, 21.2, null, null, null, null]]
  ];

  var st = { view: "one", stage: 0, oneShow: "avg", c: 0.2, b: 0.4, judgeShow: "v", fixShow: "one" };
  var NS = "http://www.w3.org/2000/svg", W = 640;

  function num(v, d, plus) { return (v < 0 ? "−" : plus && v > 0 ? "+" : "") + Math.abs(v).toFixed(d); }
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function text(p, x, y, s, anchor, muted, bold) {
    var t = el("text", { x: x, y: y, "text-anchor": anchor || "start", style: "font-size:12px;fill:var(--text-" + (muted ? "secondary" : "primary") + ")" + (bold ? ";font-weight:700" : "") }, p);
    t.textContent = s;
  }
  function line(p, x1, y1, x2, y2, css) { el("line", { x1: x1, x2: x2, y1: y1, y2: y2, style: css || "stroke:var(--gridline)" }, p); }
  function hideTip() { tip.style.opacity = "0"; }
  function hit(svg, x, y, w, h, html) {
    var r = el("rect", { x: x, y: y, width: w, height: h, fill: "transparent", tabindex: "0", role: "img", "aria-label": html.replace(/<[^>]+>/g, " ") }, svg);
    function show(e) {
      var b = r.getBoundingClientRect();
      tip.innerHTML = html;
      tip.style.left = Math.max(8, Math.min(e.clientX || b.left, innerWidth - tip.offsetWidth - 20)) + 12 + "px";
      tip.style.top = (e.clientY || b.top) + 12 + "px";
      tip.style.opacity = "1";
    }
    r.addEventListener("mousemove", show);
    r.addEventListener("mouseleave", hideTip);
    r.addEventListener("focus", function (e) { show(e); r.style.stroke = C1; });
    r.addEventListener("blur", function () { hideTip(); r.style.stroke = ""; });
  }
  function tableOf(cap, heads, rows) {
    return "<caption>" + cap + "</caption><thead><tr>" + heads.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) { return "<tr>" + r.map(function (c, i) { return i ? '<td class="num">' + c + "</td>" : "<td>" + c + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody>";
  }

  // Eq. (1): visual evidence C and response preference B of a 2x2 score matrix.
  function terms(s) { return { c: (s[0] + s[3] - s[1] - s[2]) / 4, b: (s[0] - s[1] + s[2] - s[3]) / 4 }; }
  function gaps(s) { return [s[0] - s[1], s[3] - s[2]]; } // true minus false, per image

  // Diverging bars: true minus false score. rows: [{label, sub, v}]
  function diverge(svg, rows, lo, hi, step) {
    var L = 150, R = 110, top = 34, RH = 58, h = top + rows.length * RH;
    var x = function (v) { return L + (v - lo) / (hi - lo) * (W - L - R); };
    svg.setAttribute("viewBox", "0 0 " + W + " " + (h + 44));
    for (var g = lo; g <= hi + 1e-9; g += step) { line(svg, x(g), top, x(g), h); text(svg, x(g), h + 16, num(g, 1, true), "middle", true); }
    line(svg, x(0), top - 4, x(0), h, "stroke:var(--text-secondary);stroke-width:1.5");
    text(svg, x(0) - 8, 20, "← 誤った文が高い", "end", true); text(svg, x(0) + 8, 20, "正しい文が高い →", "start", true);
    text(svg, (L + W - R) / 2, h + 36, "正しい文の点数 − 誤った文の点数（点）", "middle", true);
    rows.forEach(function (r, i) {
      var y = top + i * RH + 14, a = Math.min(x(0), x(r.v)), w = Math.max(1.5, Math.abs(x(r.v) - x(0))), bad = r.v <= 0;
      text(svg, 0, y + 12, r.label, "start", false, true); text(svg, 0, y + 28, r.sub, "start", true);
      el("rect", { x: a, y: y, width: w, height: 26, rx: Math.min(3, w / 2), style: "fill:" + (bad ? C2 : C1) }, svg);
      text(svg, bad ? x(0) + 8 : x(r.v) + 8, y + 18, num(r.v, 2, true) + (r.judge === false ? "" : bad ? "　誤り" : "　正しい"), "start", false, true);
      hit(svg, 0, y - 6, W, 40, "<b>" + r.label + "</b><br>" + r.sub + "<br>差：" + num(r.v, 2, true) + " 点");
    });
  }
  function scoreTable(cap, s) {
    var t = terms(s);
    return tableOf(cap + "（根拠 C = " + num(t.c, 2) + "、好み |B| = " + num(Math.abs(t.b), 2) + "）", ["画像", "正しい文の点数", "誤った文の点数", "差"],
      [["画像 1", num(s[0], 2), num(s[1], 2), num(s[0] - s[1], 2, true)], ["画像 2", num(s[3], 2), num(s[2], 2), num(s[3] - s[2], 2, true)]]);
  }

  var VIEWS = {
    one: function (svg) {
      var S = STAGE[st.stage], s = S.s, g = gaps(s), avg = st.oneShow === "avg";
      diverge(svg, avg ? [{ label: "2 枚の平均", sub: num((s[0] + s[3]) / 2, 2) + " 対 " + num((s[1] + s[2]) / 2, 2), v: (g[0] + g[1]) / 2, judge: false }]
        : [{ label: "画像 1（バス 1 台）", sub: num(s[0], 2) + " 対 " + num(s[1], 2), v: g[0] }, { label: "画像 2（バス 2 台）", sub: num(s[3], 2) + " 対 " + num(s[2], 2), v: g[1] }], -0.5, 2, 0.5);
      return {
        head: avg ? "平均では正しい文の点数が高い。画像ごとの誤りの有無は、この図では判断できない"
          : g[0] <= 0 ? "画像 1 では、誤った文の点数が正しい文の点数を上回っている" : "どちらの画像でも、正しい文の点数が高い",
        table: scoreTable(S.name + "、LLaVA-OV-7B、Figure 1", s)
      };
    },
    split: function (svg) {
      var c = st.c, b = st.b, s = [3 + b + c, 3 - b - c, 3 + b - c, 3 - b + c], g = gaps(s), ok = c > Math.abs(b) + 1e-9;
      diverge(svg, [{ label: "画像 1", sub: "差 = 2 ×（根拠＋好み）", v: g[0] }, { label: "画像 2", sub: "差 = 2 ×（根拠−好み）", v: g[1] }], -4, 4, 1);
      return {
        head: ok ? "根拠が好みの大きさを上回るため、どちらの画像でも正しく判定する" : c > 0 ? "根拠はあるが、好みの大きさ以下であるため、一方の画像で誤る" : "根拠がないため、少なくとも一方の画像で誤る",
        table: scoreTable("設定した値から計算した点数（合成データ）", s)
      };
    },
    judges: function (svg) {
      var both = st.judgeShow === "b", L = 170, R = 40, top = 26, RH = 25, h = top + JUDGE.length * RH, x = function (v) { return L + v / 100 * (W - L - R); };
      svg.setAttribute("viewBox", "0 0 " + W + " " + (h + 42));
      for (var g = 0; g <= 100; g += 25) { line(svg, x(g), top, x(g), h); text(svg, x(g), h + 16, String(g), "middle", true); }
      line(svg, x(100 / 6), top, x(100 / 6), h, "stroke:var(--text-secondary);stroke-dasharray:4 3");
      text(svg, x(100 / 6), top - 8, "当て推量 17", "middle", true);
      text(svg, (L + W - R) / 2, h + 35, "4 つの点数の組を全て正しく並べた割合（%）", "middle", true);
      JUDGE.forEach(function (j, i) {
        var y = top + i * RH + RH / 2;
        text(svg, L - 12, y + 4, j[0], "end");
        if (both) line(svg, x(j[1]), y, x(j[2]), y, "stroke:var(--text-muted);stroke-width:2");
        el("circle", { cx: x(j[1]), cy: y, r: 5.5, style: "stroke:var(--surface-1);stroke-width:1.5;fill:" + C2 }, svg);
        text(svg, x(j[1]) - 10, y + 4, num(j[1], 0), "end", true);
        if (both) {
          el("circle", { cx: x(j[2]), cy: y, r: 5.5, style: "stroke:var(--surface-1);stroke-width:1.5;fill:" + C1 }, svg);
          text(svg, x(j[2]) + 10, y + 4, num(j[2], 0), "start", true);
        }
        hit(svg, 0, y - RH / 2, W, RH, "<b>" + j[0] + "</b><br>判定：" + num(j[1], 1) + "%" + (both ? "<br>内部の読み取り：" + num(j[2], 1) + "%" : ""));
      });
      return {
        head: both ? "11 の判定役の全てで、内部の読み取りが判定を上回る" : "判定の正解率は 25〜65% である。見えていないのか、見えた内容を使っていないのかは、この図では判断できない",
        table: tableOf("組を全て正しく並べた割合（%）、同点の幅なし、Table S12", both ? ["判定役", "判定", "内部の読み取り", "差（ポイント）"] : ["判定役", "判定"],
          JUDGE.map(function (j) { return both ? [j[0], num(j[1], 1), num(j[2], 1), num(j[2] - j[1], 1, true)] : [j[0], num(j[1], 1)]; }))
      };
    },
    fix: function (svg) {
      var all = st.fixShow === "all", L = 262, R = 24, top = 10, RH = 25, h = top + FIX.length * RH, x = function (v) { return L + (v + 5) / 50 * (W - L - R); };
      svg.setAttribute("viewBox", "0 0 " + W + " " + (h + 42));
      for (var g = 0; g <= 40; g += 10) { line(svg, x(g), top, x(g), h); text(svg, x(g), h + 16, num(g, 0, true), "middle", true); }
      line(svg, x(0), top, x(0), h, "stroke:var(--text-secondary);stroke-width:1.5");
      text(svg, (L + W - R) / 2, h + 35, "正解率の変化（ポイント）", "middle", true);
      FIX.forEach(function (f, i) {
        var y = top + i * RH + RH / 2;
        if (!i || FIX[i - 1][0] !== f[0]) { text(svg, 0, y + 4, f[0], "start", false, true); if (i) line(svg, 0, y - RH / 2, W - R, y - RH / 2, "stroke:var(--border)"); }
        text(svg, L - 10, y + 4, f[1], "end", true);
        var tipRows = [];
        f[2].forEach(function (v, k) {
          if (!all && k !== T) return;
          tipRows.push(SIX[k] + "：" + (v === null ? "対象外" : num(v, 1, true)));
          if (v !== null) el("circle", { cx: x(v), cy: y, r: 5, style: "stroke:var(--surface-1);stroke-width:1.5;fill-opacity:.85;fill:" + (k === T ? C2 : C1) }, svg);
        });
        if (!all && f[2][T] === null) text(svg, x(0) + 10, y + 4, "対象外", "start", true);
        hit(svg, 0, y - RH / 2, W, RH, "<b>" + f[1] + "</b><br>" + tipRows.join("<br>"));
      });
      return {
        head: all ? "6 つの判定役の全てで 5 ポイント以上改善したのは、「内部を読み直す」3 つと LoReFT である" : "Qwen3-VL-8B-Thinking のみを見ると、信号を強める方法も 12〜17 ポイント改善し、有効に見える",
        table: tableOf("正解率の変化（ポイント）、Figure 4a", ["直し方"].concat(all ? SIX : [SIX[T]]), FIX.map(function (f) {
          return [f[1]].concat((all ? f[2] : [f[2][T]]).map(function (v) { return v === null ? "–" : num(v, 1, true); }));
        }))
      };
    }
  };

  var LEG = {
    one: [[C1, "正しい文の点数が高い"], [C2, "誤った文の点数が高い"]], split: [[C1, "正しい文の点数が高い"], [C2, "誤った文の点数が高い、または同点"]],
    judges: [[C2, "判定"], [C1, "内部の読み取り"]], fix: [[C2, "Qwen3-VL-8B-Thinking"], [C1, "ほかの 5 つの判定役"]]
  };

  function seg(label, opts, key) {
    var wrap = document.createElement("div"), g = document.createElement("div");
    wrap.innerHTML = '<span class="so-ctrl-label">' + label + "</span>";
    g.className = "so-tabs"; g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    opts.forEach(function (o) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "so-tab"; b.textContent = o[1];
      b.dataset.k = key + ":" + o[0];
      b.setAttribute("aria-pressed", String(st[key] === o[0]));
      b.addEventListener("click", function () {
        st[key] = o[0]; render();
        root.querySelector('[data-k="' + b.dataset.k + '"]').focus();
      });
      g.appendChild(b);
    });
    wrap.appendChild(g);
    return wrap;
  }
  function slider(label, key, min) {
    var w = document.createElement("label");
    w.innerHTML = '<span class="so-ctrl-label">' + label + "：<b></b></span>";
    var i = document.createElement("input");
    i.type = "range"; i.min = min; i.max = 1; i.step = 0.1; i.value = st[key];
    var show = function () { w.querySelector("b").textContent = num(st[key], 1, key === "b"); };
    i.addEventListener("input", function () { st[key] = Number(i.value); show(); draw(); }); // redraw the chart only, so the drag is kept
    show(); w.appendChild(i);
    return w;
  }

  function draw() {
    var body = root.querySelector(".so-body"), open = body.querySelector("details") && body.querySelector("details").open;
    hideTip();
    body.innerHTML = "";
    var svg = el("svg", { class: "so-svg", role: "group" }, body), r = VIEWS[st.view](svg);
    svg.setAttribute("aria-label", r.head);
    root.querySelector(".so-head").textContent = r.head;
    var det = document.createElement("details");
    det.open = !!open;
    det.innerHTML = '<summary>表で見る</summary><div style="overflow-x:auto"><table>' + r.table + "</table></div>";
    body.appendChild(det);
  }
  function render() {
    root.innerHTML = '<div class="so-controls"></div><div class="so-head" aria-live="polite"></div><div class="so-legend"></div><div class="so-body"></div>';
    var c = root.firstChild;
    c.appendChild(seg("調べること", [["one", "1 組の点数"], ["split", "根拠と好み"], ["judges", "11 の判定役"], ["fix", "直し方の比較"]], "view"));
    if (st.view === "one") {
      c.appendChild(seg("見せ方", [["avg", "平均のみ"], ["each", "画像ごと"]], "oneShow"));
      c.appendChild(seg("点数の種類", STAGE.map(function (s, i) { return [i, s.name]; }), "stage"));
    } else if (st.view === "split") {
      c.appendChild(slider("画像の根拠 C", "c", 0));
      c.appendChild(slider("文 1 への好み B（負は文 2）", "b", -1));
    } else if (st.view === "judges") c.appendChild(seg("見せ方", [["v", "判定のみ"], ["b", "内部の読み取りも並べる"]], "judgeShow"));
    else c.appendChild(seg("見せ方", [["one", "1 つの判定役のみ"], ["all", "6 つの判定役を並べる"]], "fixShow"));
    root.querySelector(".so-legend").innerHTML = LEG[st.view].map(function (l) { return '<span><span class="so-sw" style="background:' + l[0] + '"></span>' + l[1] + "</span>"; }).join("");
    draw();
  }
  // self-check: the decomposition must reproduce the C and |B| printed in Figure 1
  STAGE.forEach(function (s, i) {
    var t = terms(s.s), p = [[0.05, 0.07], [0.64, 0.29], [0.17, 0.13]][i];
    console.assert(Math.abs(t.c - p[0]) < 0.011 && Math.abs(Math.abs(t.b) - p[1]) < 0.011, "Figure 1 mismatch", s.name, t);
  });
  render();
})();
