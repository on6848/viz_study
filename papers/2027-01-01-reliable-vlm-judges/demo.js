// Demo for "Towards Reliable VLM Judges: State-Conditional Invariance and Presentation-Aware Diagnostics" (Zhang et al., arXiv:2611.13596).
// "toy" view: five rule-based judges made up for explanation. "paper" view: values printed in Table 2 and Table 22 of the paper.
(function () {
  "use strict";
  var root = document.getElementById("sc-demo");
  var tip = document.getElementById("tooltip");
  if (!root) return;

  // ---- toy data: a record = frames shown + wording + whether the robot really reached the flag
  var PATH = [[[0, 3]], [[0, 3], [0, 1]], [[0, 3], [0, 1], [2, 1]], [[0, 3], [0, 1], [3, 1], [3, 3]]];
  var BASE = { order: [0, 1, 2, 3], noise: false, bad: false, goal: [3, 3] };
  var CHANGES = [
    ["order", "コマを逆順に並べる", "逆順", { order: [3, 2, 1, 0] }],
    ["noise", "画像にノイズを加える", "ノイズ", { noise: true }],
    ["bad", "前置きの文を変える", "前置き", { bad: true }],
    ["goal", "旗を別の場所へ動かす", "旗の移動", { goal: [3, 0] }]
  ].map(function (c) { return { key: c[0], name: c[1], short: c[2], world: c[0] === "goal", rec: Object.assign({}, BASE, c[3]) }; });
  function at(frame, goal) { var p = PATH[frame][PATH[frame].length - 1]; return p[0] === goal[0] && p[1] === goal[1]; }
  function reached(r) { return r.order.some(function (f) { return at(f, r.goal); }); }
  var JUDGES = [
    ["いつも「失敗」と答える", function () { return false; }],
    ["いつも「成功」と答える", function () { return true; }],
    ["最後に映るコマのみを見る", function (r) { return at(r.order[3], r.goal); }],
    ["前置きの文に従う", function (r) { return !r.bad && reached(r); }],
    ["起きたことを読み取る", reached]
  ].map(function (j) {
    var o = j[1](BASE), v = CHANGES.map(function (c) { return j[1](c.rec); });
    return { name: j[0], base: o, v: v, stable: v.filter(function (x, i) { return !CHANGES[i].world && x === o; }).length, tells: o && !v[3] };
  });

  // ---- Table 2: [model, VCC_rep, raw IDR Composite, raw IDR Split, label offsets for C and S: dx, dy, anchor]
  var T2 = [
    ["Claude Sonnet 4.6", .924, .06, .12, [0, -10, "middle"], [0, -10, "middle"], "Claude"],
    ["GPT-4o", .706, .22, .72, [0, -10, "middle"], [9, -5, "start"], "GPT-4o"],
    ["GPT-5.4", 1, .06, .06, [-9, 15, "end"], [-9, 14, "end"], "GPT-5.4"],
    ["Gemini 3 Flash", .707, .67, .67, [0, -10, "middle"], [9, 8, "start"], "Gemini 3"],
    ["Gemini 2.5 Flash Lite", .796, .28, .56, [0, -10, "middle"], [0, 18, "middle"], "Gemini 2.5"],
    ["Gemini 2.0 Flash", .544, 0, .53, [-8, 18, "middle"], [0, -10, "middle"], "Gemini 2.0"],
    ["Kimi K2.5", .661, .36, .72, [0, -10, "middle"], [-9, -5, "end"], "Kimi"],
    ["Qwen3-32B", .667, 0, 0, [-4, -10, "middle"], [-4, -10, "middle"], "Qwen 32B"],
    ["Qwen3-235B", .743, 0, 0, [6, 18, "middle"], [6, 18, "middle"], "Qwen 235B"],
    ["Qwen3-8B", .407, 0, 0, [0, -10, "middle"], [0, -10, "middle"], "Qwen 8B"]
  ];
  // Table 22, Task D, 432 groups: [model, p_active, CF rejection, raw IDR, label offset]
  var T22 = [
    ["Gemini 3 Flash", .972, .637, .613, [-9, -9, "end"]],
    ["GPT-5.4", .720, .530, .322, [0, -11, "middle"]],
    ["Claude Sonnet 4.6", .113, .933, .088, [11, 4, "start"]],
    ["Qwen3-32B", 1, 0, 0, [-10, -8, "end"]]
  ];

  var st = { view: "toy", show: "one", change: "order", data: "stab", two: 0, rep: 2 };
  var NS = "http://www.w3.org/2000/svg", HI = "var(--series-1)", MUTE = "var(--text-muted)", W, NARROW;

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
    var r = el("rect", { x: x, y: y, width: w, height: h, rx: 4, fill: "transparent", tabindex: "0", role: "img", "aria-label": html.replace(/<[^>]+>/g, " ") }, svg);
    r.addEventListener("mousemove", function (e) { showTip(e, html); });
    r.addEventListener("mouseleave", hideTip);
    r.addEventListener("focus", function (e) { showTip(e, html); r.style.stroke = HI; });
    r.addEventListener("blur", function () { hideTip(); r.style.stroke = ""; });
  }
  function seg(label, opts, key) {
    var w = document.createElement("div");
    w.innerHTML = '<span class="sc-ctrl-label">' + label + '</span><div class="sc-tabs" role="group" aria-label="' + label + '"></div>';
    opts.forEach(function (o, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "sc-tab"; b.textContent = o[1];
      b.setAttribute("aria-pressed", String(o[0] === st[key]));
      b.addEventListener("click", function () {
        st[key] = o[0]; hideTip(); render();
        root.querySelector('[aria-label="' + label + '"]').children[i].focus(); // keep keyboard focus after redraw
      });
      w.lastChild.appendChild(b);
    });
    return w;
  }
  function word(v) { return v ? "成功" : "失敗"; }
  function pct(v) { return (v * 100).toFixed(1).replace(/\.0$/, "") + "%"; }

  function frame(svg, x, y, s, f, r) {
    var c = s / 4, pts = PATH[f], e = pts[pts.length - 1];
    function X(v) { return x + (v + .5) * c; } function Y(v) { return y + (v + .5) * c; }
    el("rect", { x: x, y: y, width: s, height: s, rx: 3, style: "fill:var(--surface-page);stroke:var(--baseline)" }, svg);
    line(svg, x + 2 * c, y + 1, x + 2 * c, y + c, "stroke:" + MUTE + ";stroke-width:3");
    line(svg, x + 2 * c, y + 2 * c, x + 2 * c, y + s - 1, "stroke:" + MUTE + ";stroke-width:3");
    el("polyline", { points: pts.map(function (p) { return X(p[0]) + "," + Y(p[1]); }).join(" "), style: "fill:none;stroke:" + HI + ";stroke-width:2;opacity:.5" }, svg);
    var gx = X(r.goal[0]), gy = Y(r.goal[1]), k = c * .38; // flag
    line(svg, gx - k * .6, gy - k, gx - k * .6, gy + k, "stroke:var(--text-primary);stroke-width:1.5");
    el("path", { d: "M" + (gx - k * .6) + " " + (gy - k) + "l" + k * 1.5 + " " + k * .55 + "l" + -k * 1.5 + " " + k * .55 + "z", style: "fill:var(--series-2)" }, svg);
    el("circle", { cx: X(e[0]), cy: Y(e[1]), r: c * .3, style: "fill:" + HI + (at(f, r.goal) ? ";opacity:.75" : "") }, svg);
    if (r.noise) for (var i = 0, n = 7; i < 34; i++) { n = (n * 73 + f * 31 + 17) % 1009; el("rect", { x: x + 1 + (n % 97) / 97 * (s - 4), y: y + 1 + (n % 89) / 89 * (s - 4), width: 2, height: 2, style: "fill:" + MUTE }, svg); }
  }
  function chip(svg, x, y, w, v, ring) {
    el("rect", { x: x, y: y, width: w, height: 24, rx: 6, style: "fill:" + (v ? "color-mix(in srgb, var(--series-1) 22%, var(--surface-1))" : "var(--surface-page)") + ";stroke:" + (ring ? "var(--series-2);stroke-width:2.5" : "var(--baseline)") }, svg);
    text(svg, x + w / 2, y + 16, word(v), { a: "middle", s: NARROW ? 11 : 12, w: 600 });
  }

  function drawOne(svg) {
    var ci = CHANGES.findIndex(function (c) { return c.key === st.change; }), c = CHANGES[ci];
    var gap = NARROW ? 14 : 40, side = (W - gap) / 2, s = side / 4 - 4;
    [["元の記録", BASE], ["変えた後の記録", c.rec]].forEach(function (b, k) {
      var x0 = k * (side + gap);
      text(svg, x0, 13, b[0], { w: 700, s: 12.5 });
      b[1].order.forEach(function (f, i) {
        frame(svg, x0 + i * (s + 5), 22, s, f, b[1]);
        text(svg, x0 + i * (s + 5) + s / 2, 36 + s, String(i + 1), { a: "middle", s: 10.5, c: "muted" });
      });
      text(svg, x0, 54 + s, "前置き：" + (b[1].bad ? "「失敗の可能性」" : "中立"), { s: 11, c: "secondary", w: b[1].bad ? 700 : 400 });
      text(svg, x0, 72 + s, "実際の結果：" + word(reached(b[1])), { s: 11.5, w: 700 });
    });
    var y = 92 + s, H = NARROW ? 54 : 36, nx = NARROW ? 0 : 200, cw = NARROW ? 60 : 74, good = 0;
    JUDGES.forEach(function (j, i) {
      var ty = y + i * H, cy = ty + (NARROW ? 20 : 4), v = j.v[ci], ok = v === reached(c.rec) && j.base, fixed = v === j.base;
      var should = c.world ? !fixed : fixed;
      good += should;
      line(svg, 0, ty - 2, W, ty - 2, "stroke:var(--gridline)");
      text(svg, 0, NARROW ? ty + 14 : ty + 20, j.name, { w: 600 });
      chip(svg, nx, cy, cw, j.base);
      text(svg, nx + cw + 15, cy + 16, "→", { a: "middle", c: "secondary" });
      chip(svg, nx + cw + 30, cy, cw, v);
      text(svg, nx + 2 * cw + (NARROW ? 40 : 50), cy + 16, (should ? "✓ " : "✕ ") + (fixed ? "変えなかった" : "変えた"), { w: should ? 400 : 700 });
      hit(svg, 1, ty, W - 2, H - 4, "<b>" + j.name + "</b><br>元の記録：「" + word(j.base) + "」<br>変えた後：「" + word(v) + "」（実際は" + word(reached(c.rec)) + "）<br>" + (ok ? "どちらの記録にも正しく答えた" : "少なくとも一方の記録で答えを誤った"));
    });
    svg.setAttribute("viewBox", "0 0 " + W + " " + (y + 5 * H));
    return (c.world ? "実際の結果が変わったため、判定を変えるのが適切" : "実際の結果は同じであるため、判定を変えないのが適切") + "：適切な判定役は 5 つのうち " + good + " つ";
  }

  function drawAll(svg) {
    var nx = NARROW ? 0 : 186, cols = ["元"].concat(CHANGES.map(function (c) { return c.short; })), cw = NARROW ? 43 : 54, x1 = nx + 5 * (cw + 4) + 8, sw = (W - x1) / 2, H = NARROW ? 50 : 36;
    cols.forEach(function (c, i) { text(svg, nx + i * (cw + 4) + cw / 2, 28, c, { a: "middle", s: NARROW ? 10 : 11, c: "secondary", w: i === 4 ? 700 : 400 }); });
    text(svg, nx + 2.5 * (cw + 4) - 2 + (cw + 4) * .0, 12, "見せ方の変更", { a: "middle", s: 10.5, c: "muted" });
    text(svg, x1 + sw / 2, 28, "安定", { a: "middle", s: 11, w: 700 });
    text(svg, x1 + sw * 1.5, 28, NARROW ? "区別" : "成否の区別", { a: "middle", s: 11, w: 700 });
    JUDGES.forEach(function (j, i) {
      var ty = 38 + i * H, cy = ty + (NARROW ? 18 : 3);
      line(svg, 0, ty - 2, W, ty - 2, "stroke:var(--gridline)");
      text(svg, 0, NARROW ? ty + 13 : ty + 20, j.name, { w: 600, s: 12 });
      [j.base].concat(j.v).forEach(function (v, k) {
        var truth = k !== 4;
        chip(svg, nx + k * (cw + 4), cy, cw, v, v !== truth);
      });
      text(svg, x1 + sw / 2, cy + 16, j.stable + "/3", { a: "middle", w: 600 });
      text(svg, x1 + sw * 1.5, cy + 16, j.tells ? "✓" : "✕", { a: "middle", w: 700, s: 14 });
      hit(svg, 1, ty, W - 2, H - 4, "<b>" + j.name + "</b><br>見せ方を変えても判定が同じ：3 つのうち " + j.stable + " つ<br>元の記録を「成功」、旗を動かした記録を「失敗」と判定：" + (j.tells ? "できた" : "できなかった"));
    });
    svg.setAttribute("viewBox", "0 0 " + W + " " + (38 + 5 * H));
    return "安定していて、成功と失敗も区別できる判定役は 5 つのうち " + JUDGES.filter(function (j) { return j.stable === 3 && j.tells; }).length + " つのみ";
  }

  // Rows of dots on one 0–100% axis, highest first.
  function dots(svg, rows, note) {
    rows = rows.slice().sort(function (a, b) { return b[1] - a[1]; });
    var x0 = NARROW ? 8 : 176, x1 = W - 52, H = NARROW ? 36 : 27, top = 26, bot = top + rows.length * H;
    function x(v) { return x0 + v * (x1 - x0); }
    text(svg, NARROW ? 0 : x0, 13, note, { s: 11.5, c: "secondary" });
    for (var k = 0; k <= 4; k++) {
      line(svg, x(k / 4), top, x(k / 4), bot, "stroke:var(--gridline)");
      text(svg, x(k / 4), bot + 15, k * 25 + "%", { a: "middle", s: 10.5, c: "muted" });
    }
    rows.forEach(function (r, i) {
      var cy = top + i * H + (NARROW ? 26 : H / 2);
      text(svg, NARROW ? x0 : x0 - 12, NARROW ? cy - 11 : cy + 4, r[0], { a: NARROW ? "start" : "end" });
      line(svg, x0, cy, x(r[1]), cy, "stroke:" + HI + ";stroke-width:2;opacity:.45");
      el("circle", { cx: x(r[1]), cy: cy, r: 5.5, style: "fill:" + HI + ";stroke:var(--surface-1);stroke-width:2" }, svg);
      text(svg, x(r[1]) + 10, cy + 4, pct(r[1]), { s: 11.5 });
      hit(svg, 1, top + i * H, W - 2, H, "<b>" + r[0] + "</b><br>" + note + "：" + pct(r[1]));
    });
    svg.setAttribute("viewBox", "0 0 " + W + " " + (bot + 24));
  }

  // pts: [name, x, y, [dx, dy, anchor], tooltip]
  function scatter(svg, pts, xl, yl, notes) {
    var L = 36, x0 = L + 8, x1 = W - 14, y0 = 32, y1 = y0 + (NARROW ? 250 : 320);
    function x(v) { return x0 + v * (x1 - x0); } function y(v) { return y1 - v * (y1 - y0); }
    text(svg, 0, 13, "↑ " + yl, { s: 11.5, c: "secondary" });
    el("rect", { x: x(.5), y: y(1), width: x(1) - x(.5), height: y(.5) - y(1), style: "fill:color-mix(in srgb, var(--series-1) 9%, var(--surface-1))" }, svg);
    for (var k = 0; k <= 4; k++) {
      var t = k / 4;
      line(svg, x(t), y0, x(t), y1 + 24, "stroke:var(--gridline)"); line(svg, x0, y(t), x1, y(t), "stroke:" + (k ? "var(--gridline)" : "var(--baseline)"));
      text(svg, x(t), y1 + 38, t * 100 + "%", { a: k === 4 ? "end" : "middle", s: 10.5, c: "muted" });
      text(svg, x0 - 8, y(t) + 4, t * 100 + "%", { a: "end", s: 10.5, c: "muted" });
    }
    text(svg, x1, y1 + 56, xl + " →", { a: "end", s: 11.5, c: "secondary" });
    notes.forEach(function (n) { text(svg, x(n[1]), y(n[2]), n[0], { a: n[3], s: 11.5, w: 700, c: "secondary" }); });
    pts.forEach(function (p) {
      var cx = x(p[1]), cy = y(p[2]);
      el("circle", { cx: cx, cy: cy, r: 5.5, style: "fill:" + HI + ";stroke:var(--surface-1);stroke-width:2" }, svg);
      text(svg, cx + p[3][0], cy + p[3][1], p[0], { a: p[3][2], s: NARROW ? 10 : 11.5 });
    });
    pts.forEach(function (p) { hit(svg, x(p[1]) - 11, y(p[2]) - 11, 22, 22, p[4]); });
    svg.setAttribute("viewBox", "0 0 " + W + " " + (y1 + 64));
  }

  function row(cells) { return "<tr>" + cells.map(function (c, i) { return (i ? "<td class=num>" : "<td>") + c + "</td>"; }).join("") + "</tr>"; }
  function head(caption, cells) { return "<caption>" + caption + "</caption><thead><tr>" + cells.map(function (c) { return "<th>" + c + "</th>"; }).join("") + "</tr></thead>"; }

  function drawToy(svg, table, leg) {
    table.innerHTML = head("仮の判定役の答え（説明用に作ったもの）", ["判定役", "元の記録"].concat(CHANGES.map(function (c) { return c.name; }), ["安定（3 つのうち）", "成否の区別"])) + "<tbody>" +
      JUDGES.map(function (j) { return row([j.name, word(j.base)].concat(j.v.map(word), [j.stable, j.tells ? "できた" : "できない"])); }).join("") + "</tbody>";
    if (st.show === "one") {
      leg.innerHTML = '<span><i style="background:' + HI + ';border-radius:50%;width:10px"></i>ロボット</span><span><i style="background:var(--series-2);width:10px"></i>旗</span><span>✓ 適切　✕ 不適切</span>';
      return drawOne(svg);
    }
    if (st.show === "all") {
      leg.innerHTML = '<span><i style="border:2px solid var(--series-2)"></i>実際の結果と違う答え</span>';
      return drawAll(svg);
    }
    dots(svg, JUDGES.map(function (j) { return [j.name, j.stable / 3]; }), "見せ方を変えても判定が同じだった割合");
    return "安定度のみを見ると、いつも同じ答えを返す判定役も満点になる";
  }

  function drawPaper(svg, table) {
    if (st.data === "stab") {
      var rep = st.rep === 2 ? "1 枚にまとめた画像" : "コマごとの画像";
      table.innerHTML = head("出典：論文の Table 2（Task C）", ["判定役", "2 つの渡し方で判定が同じ割合", "見分けた割合（1 枚にまとめた画像）", "見分けた割合（コマごとの画像）"]) + "<tbody>" + T2.map(function (r) { return row([r[0], pct(r[1]), pct(r[2]), pct(r[3])]); }).join("") + "</tbody>";
      if (!st.two) { dots(svg, T2, "2 つの渡し方で判定が同じだった割合"); return "安定度のみでは、GPT-5.4（100%）と Claude Sonnet 4.6（92.4%）が上位 2 つ"; }
      scatter(svg, T2.map(function (r) {
        return [r[6], r[1], r[st.rep], r[st.rep + 2], "<b>" + r[0] + "</b><br>2 つの渡し方で判定が同じ：" + pct(r[1]) + "<br>成功と失敗を見分けた（" + rep + "）：" + pct(r[st.rep])];
      }), "2 つの渡し方で判定が同じだった割合", "成功と失敗の組を見分けた割合（" + rep + "）", [["安定し、見分けられる", .99, .93, "end"]]);
      return st.rep === 2 ? "安定度が上位の 2 つが見分けたのは、成功と失敗の組の 6% にとどまる" : "コマごとに渡しても、安定度が上位の 2 つが見分けたのは 6% と 12%";
    }
    table.innerHTML = head("出典：論文の Table 22（Task D、432 組）。2 つの割合の平均は、このページで計算した値", ["判定役", "2 つの割合の平均", "成功を「成功」と判定", "失敗を「失敗」と判定", "組の両方に正しく判定"]) + "<tbody>" +
      T22.map(function (r) { return row([r[0], pct((r[1] + r[2]) / 2), pct(r[1]), pct(r[2]), pct(r[3])]); }).join("") + "</tbody>";
    if (!st.two) { dots(svg, T22.map(function (r) { return [r[0], (r[1] + r[2]) / 2]; }), "正しく判定した割合（2 種類の記録の平均）"); return "平均のみでは、Claude Sonnet 4.6（52.3%）と Qwen3-32B（50%）は同程度に見える"; }
    scatter(svg, T22.map(function (r) {
      return [r[0], r[1], r[2], r[4], "<b>" + r[0] + "</b><br>成功を「成功」と判定：" + pct(r[1]) + "<br>失敗を「失敗」と判定：" + pct(r[2]) + "<br>組の両方に正しく判定：" + pct(r[3])];
    }), "成功の記録を「成功」と判定した割合", "失敗の記録を「失敗」と判定した割合", [["「失敗」に偏る", .02, .8, "start"], ["「成功」に偏る", .98, .15, "end"], ["両方を正しく判定", .99, .93, "end"]]);
    return "Claude Sonnet 4.6 は「失敗」に、Qwen3-32B は「成功」に偏っている";
  }

  function render() {
    NARROW = root.clientWidth < 460;
    W = NARROW ? 310 : 640;
    root.innerHTML = "";
    var c = document.createElement("div");
    c.className = "sc-controls";
    c.appendChild(seg("データ", [["toy", "仮の判定役で試す"], ["paper", "論文の測定値"]], "view"));
    if (st.view === "toy") {
      c.appendChild(seg("見せ方", [["one", "変更を 1 つずつ試す"], ["stab", "安定度のみ"], ["all", "安定度と成否の区別"]], "show"));
      if (st.show === "one") c.appendChild(seg("記録に加える変更", CHANGES.map(function (x) { return [x.key, x.name]; }), "change"));
    } else {
      c.appendChild(seg("調べる内容", [["stab", "安定度と見分ける力"], ["acc", "正解率の内訳"]], "data"));
      c.appendChild(seg("見せ方", [[0, "1 つの点数"], [1, "2 つの割合に分ける"]], "two"));
      if (st.data === "stab" && st.two) c.appendChild(seg("コマの渡し方", [[2, "1 枚にまとめた画像"], [3, "コマごとの画像"]], "rep"));
    }
    root.appendChild(c);
    var hd = document.createElement("div");
    hd.className = "sc-head"; hd.setAttribute("role", "status");
    root.appendChild(hd);
    var svg = el("svg", { class: "sc-svg", role: "group", "aria-label": "判定役ごとの結果のグラフ" }, root);
    var leg = document.createElement("div");
    leg.className = "sc-legend";
    root.appendChild(leg);
    var det = document.createElement("details");
    det.innerHTML = '<summary>表で見る</summary><div style="overflow-x:auto"><table></table></div>';
    root.appendChild(det);
    hd.textContent = (st.view === "toy" ? drawToy : drawPaper)(svg, det.querySelector("table"), leg);
  }
  render();
  window.addEventListener("resize", function () { if ((root.clientWidth < 460) !== NARROW) render(); });
})();
