// Demo for "Visual Stenography" (Proma et al., arXiv:2510.11927).
// Views "draw" and "show" use synthetic data generated below. View "count" copies the paper's Fig. 9(c) and 9(d).
(function () {
  "use strict";
  var N = 240, CYC = 8, PEAK = 0.62, VALLEY = 0.3;
  var LEVELS = [["none", "なし", null], ["30", "30 dB", 30], ["20", "20 dB", 20], ["10", "10 dB", 10], ["5", "5 dB", 5]];

  function bump(t, c, w) { return Math.exp(-Math.pow((t - c) / w, 2)); }
  function trend(t) { return 0.9 * t + 0.25 * Math.sin(t * 5 - 0.6); }
  function range(f) { return Array.from({ length: N }, function (_, i) { return f(i / (N - 1), i); }); }
  function gauss() { // seeded, so every reader sees the same noise
    var s = 20261229;
    function r() { s = (s * 1664525 + 1013904223) >>> 0; return (s + 1) / 4294967297; }
    return range(function () { return Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r()); });
  }
  var NOISE = gauss(), TREND = range(trend);
  function sig(t, amp, cyc, shift) {
    return trend(t) + amp * Math.sin(2 * Math.PI * cyc * (t + shift)) + 0.52 * bump(t, PEAK + shift, 0.012) - 0.48 * bump(t, VALLEY + shift, 0.012);
  }
  var SIGNAL = range(function (t) { return sig(t, 0.16, CYC, 0); });
  function variance(a) { var m = a.reduce(function (p, q) { return p + q; }, 0) / a.length; return a.reduce(function (p, q) { return p + (q - m) * (q - m); }, 0) / a.length; }
  // SNR (dB) = 10 log10(var(signal) / var(noise))
  function sigma(db) { return db === null ? 0 : Math.sqrt(variance(SIGNAL) / Math.pow(10, db / 10)); }
  function series(db) { var k = sigma(db); return SIGNAL.map(function (v, i) { return v + k * NOISE[i]; }); }
  function smooth(a, half) {
    return a.map(function (_, i) {
      var s = 0, n = 0;
      for (var j = Math.max(0, i - half); j <= Math.min(N - 1, i + half); j++) { s += a[j]; n++; }
      return s / n;
    });
  }
  // Schematic sketches of the three strategies (not participants' drawings).
  function sketch(type, db) {
    if (type === "T") return TREND.slice();
    var clean = range(function (t) { return sig(t, 0.13, CYC - 1, 0.008); });
    if (type === "D") return clean;
    var k = sigma(db) * 0.6;
    return clean.map(function (v, i) { return v + k * NOISE[(i + 37) % N]; });
  }
  // The paper's grouping rule: which features survive in the sketch (all four features are present in this chart).
  function classify(f) {
    if (!f.trend) return "A";
    if (f.period && f.peak) return f.noise ? "R" : "D";
    return !f.period && !f.peak ? "T" : "A";
  }
  // Height of the prominent peak above the trend, relative to the noise-free signal.
  function peakRatio(a) {
    var c = Math.round(PEAK * (N - 1)), top = -9, ref = -9;
    for (var i = c - 6; i <= c + 6; i++) { top = Math.max(top, a[i] - TREND[i]); ref = Math.max(ref, SIGNAL[i] - TREND[i]); }
    return top / ref;
  }
  // [Replicator, Trend Keeper, De-noiser, Anomaly]: Fig. 9(c) and Fig. 9(d)
  var BY_NOISE = [["追加なし", 23, 4, 8, 1], ["30 dB", 27, 2, 7, 0], ["20 dB", 24, 8, 4, 0], ["10 dB", 20, 9, 6, 1], ["5 dB", 21, 10, 4, 1]];
  var BY_DATA = [["失業率", 17, 1, 1, 1], ["シカゴの殺人率", 15, 3, 1, 1], ["観光客数", 15, 0, 5, 0], ["Apple の株価", 12, 4, 3, 1], ["気温", 12, 1, 7, 0], ["脳波", 12, 6, 2, 0], ["電波天文の信号", 11, 4, 5, 0], ["国内線の便数", 11, 7, 2, 0], ["Doge コイン", 10, 7, 3, 0]];
  var TOTAL = [["全 180 枚", 115, 33, 29, 3]];
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { N: N, TREND: TREND, SIGNAL: SIGNAL, series: series, smooth: smooth, sketch: sketch, classify: classify, peakRatio: peakRatio, BY_NOISE: BY_NOISE, BY_DATA: BY_DATA, TOTAL: TOTAL };
    return;
  }

  var root = document.getElementById("vs-demo"), tip = document.getElementById("tooltip");
  if (!root) return;
  var TYPES = {
    R: { name: "Replicator", ja: "全てを写す", c: "var(--series-1)" },
    T: { name: "Trend Keeper", ja: "傾向のみ残す", c: "var(--series-2)" },
    D: { name: "De-noiser", ja: "ノイズを除く", c: "var(--series-3)" },
    A: { name: "Anomaly", ja: "3 つに当てはまらない", c: "var(--text-muted)" }
  };
  var ORDER = ["R", "T", "D", "A"], MINE = "var(--series-7)", GRAY = "var(--text-muted)";
  var FEATS = [["trend", "全体の傾向"], ["period", "周期（波の繰り返し）"], ["peak", "目立つ山と谷"], ["noise", "細かいぎざぎざ"]];
  var st = { view: "draw", level: "10", over: "mine", treat: "raw", split: "all" };
  var mine = null, feats = { trend: false, period: false, peak: false, noise: false };
  var NS = "http://www.w3.org/2000/svg", W = 640, H = 230, PAD = 10;

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function text(p, x, y, s, anchor, ink, size) {
    var t = el("text", { x: x, y: y, "text-anchor": anchor || "start", style: "fill:var(--text-" + (ink || "primary") + ");font-size:" + (size || 12) + "px" }, p);
    t.textContent = s;
    return t;
  }
  function div(cls, html, parent) {
    var d = document.createElement("div");
    d.className = cls;
    d.innerHTML = html || "";
    parent.appendChild(d);
    return d;
  }
  function seg(key, label, opts, parent) {
    var w = div("vs-ctrl", '<span class="vs-ctrl-label">' + label + "</span>", parent), g = div("vs-tabs", "", w);
    g.setAttribute("role", "group");
    g.setAttribute("aria-label", label);
    opts.forEach(function (o) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "vs-tab";
      b.textContent = o[1];
      b.dataset.k = key + ":" + o[0];
      b.setAttribute("aria-pressed", String(st[key] === o[0]));
      b.addEventListener("click", function () {
        if (key === "level" && st.level !== o[0]) resetMine();
        st[key] = o[0];
        render();
        root.querySelector('[data-k="' + key + ":" + o[0] + '"]').focus();
      });
      g.appendChild(b);
    });
  }
  function resetMine() { mine = null; feats = { trend: false, period: false, peak: false, noise: false }; }
  function db() { return LEVELS.filter(function (l) { return l[0] === st.level; })[0][2]; }
  function levelName() { return LEVELS.filter(function (l) { return l[0] === st.level; })[0][1]; }
  function showTip(e, box, html) {
    tip.innerHTML = html;
    var r = box.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.bottom;
    tip.style.left = Math.max(8, Math.min(x + 12, innerWidth - tip.offsetWidth - 8)) + "px";
    tip.style.top = Math.min(y + 12, innerHeight - tip.offsetHeight - 8) + "px";
    tip.style.opacity = "1";
  }
  function hideTip() { tip.style.opacity = "0"; }

  // The y range follows the noisy series' own minimum and maximum, as in the paper's stimuli.
  function scale(h) {
    var a = series(db()), lo = Math.min.apply(null, a), hi = Math.max.apply(null, a);
    return { x: function (i) { return PAD + i * (W - 2 * PAD) / (N - 1); }, y: function (v) { return h - PAD - (v - lo) / (hi - lo) * (h - 2 * PAD); } };
  }
  function path(a, s) { return a.map(function (v, i) { return (i ? "L" : "M") + s.x(i).toFixed(1) + " " + s.y(v).toFixed(1); }).join(" "); }
  function stroke(svg, d, c, w) { return el("path", { d: d, style: "fill:none;stroke:" + c + ";stroke-width:" + w + ";stroke-linejoin:round;stroke-linecap:round" }, svg); }
  function panel(h, label, parent) {
    var svg = el("svg", { class: "vs-svg", viewBox: "0 0 " + W + " " + h, role: "img", "aria-label": label }, parent);
    el("rect", { x: 0.5, y: 0.5, width: W - 1, height: h - 1, rx: 8, style: "fill:var(--surface-page);stroke:var(--border)" }, svg);
    return svg;
  }

  function renderDraw() {
    var h = W > 480 ? 190 : 140, s = scale(h);
    div("vs-cap", "手本のグラフ（説明用の合成データ、追加したノイズ：" + levelName() + "）", root);
    stroke(panel(h, "手本の折れ線グラフ。右上がりの傾向、8 回の波、山と谷が 1 つずつある", root), path(series(db()), s), GRAY, 1.4);

    var own = st.over === "mine", t = TYPES[st.over];
    div("vs-cap", own ? (mine ? "手本（灰色）に、描いた線（紫）を重ねた結果" : "描く場所：重要だと思う特徴が残るように、左から右へ一筆で描く") : "手本（灰色）に、" + t.name + "（" + t.ja + "）の描き方の見本を重ねた結果", root);
    var svg = panel(h, own ? "線を描く場所" : t.name + " の見本を手本に重ねた図", root);
    if (own && !mine) pen(svg, h);
    else {
      stroke(svg, path(series(db()), s), GRAY, 1.2);
      if (own) stroke(svg, "M" + mine.map(function (p) { return (p[0] * W).toFixed(1) + " " + (p[1] * h).toFixed(1); }).join(" L"), MINE, 2.4);
      else stroke(svg, path(sketch(st.over, db()), s), t.c, 2);
    }
    if (!own) return;
    if (!mine) { div("vs-note", "マウスかペン、指で描く。線を離すと、手本と重ねて表示する。描かずに「重ねる線」から見本を選ぶこともできる。", root); return; }
    var b = document.createElement("button");
    b.type = "button";
    b.className = "vs-tab";
    b.textContent = "描き直す";
    b.addEventListener("click", function () { resetMine(); render(); });
    root.appendChild(b);
    var f = document.createElement("fieldset");
    f.className = "vs-feats";
    f.innerHTML = "<legend>描いた線に残した特徴</legend>" + FEATS.map(function (x) {
      return '<label><input type="checkbox" data-f="' + x[0] + '"' + (feats[x[0]] ? " checked" : "") + "> " + x[1] + "</label>";
    }).join("");
    root.appendChild(f);
    var out = div("vs-head", "", root);
    out.setAttribute("aria-live", "polite");
    function verdict() {
      var any = FEATS.some(function (x) { return feats[x[0]]; }), k = TYPES[classify(feats)];
      out.innerHTML = any ? '<i style="background:' + k.c + '"></i>論文の分け方では ' + k.name + "（" + k.ja + "）" : "残した特徴を選ぶと、論文の分け方での型を表示する";
    }
    f.addEventListener("change", function (e) { feats[e.target.dataset.f] = e.target.checked; verdict(); });
    verdict();
  }
  function pen(svg, h) {
    var pts = null, line = stroke(svg, "", MINE, 2.4);
    svg.classList.add("vs-pen");
    text(svg, W / 2, h / 2, "ここに描く", "middle", "muted", 14);
    function at(e) {
      var r = svg.getBoundingClientRect();
      return [Math.max(0, Math.min(W, (e.clientX - r.left) * W / r.width)), Math.max(0, Math.min(h, (e.clientY - r.top) * h / r.height))];
    }
    svg.addEventListener("pointerdown", function (e) {
      if (pts) return;
      e.preventDefault();
      svg.setPointerCapture(e.pointerId);
      pts = [at(e)];
      svg.querySelector("text").remove();
    });
    svg.addEventListener("pointermove", function (e) {
      if (!pts) return;
      var p = at(e), q = pts[pts.length - 1];
      if (p[0] < q[0]) p[0] = Math.min(W, q[0] + 0.1); // same correction as the paper: time never runs backwards
      pts.push(p);
      line.setAttribute("d", "M" + pts.map(function (v) { return v[0].toFixed(1) + " " + v[1].toFixed(1); }).join(" L"));
    });
    function end() {
      if (!pts) return;
      if (pts.length > 8 && pts[pts.length - 1][0] - pts[0][0] > W * 0.3) mine = pts.map(function (p) { return [p[0] / W, p[1] / h]; }); // fractions, so the sketch survives a resize
      // a tap or a tiny mark is not a sketch
      pts = null;
      render();
    }
    svg.addEventListener("pointerup", end);
    svg.addEventListener("pointercancel", end);
  }

  function shown() { var a = series(db()); return st.treat === "smooth" ? smooth(a, 14) : a; }
  function renderShow() {
    var a = shown(), s = scale(H), note = st.treat === "note", pct = Math.round(peakRatio(a) * 100);
    div("vs-head", st.treat === "smooth" ? "強くならすと傾向は読みやすくなるが、山の高さは元の " + pct + "% に縮む"
      : note ? "細かい変動を残したまま、本物の山と谷の位置が分かる"
      : db() !== null && db() <= 10 ? "本物の山と谷を、ノイズによる上下と区別しにくい" : "ノイズが小さいため、山と谷をそのまま読み取れる", root);
    var svg = panel(H, "見せ方を変えた折れ線グラフ", root);
    svg.setAttribute("tabindex", "0");
    if (st.treat === "smooth") stroke(svg, path(series(db()), s), "var(--gridline)", 1);
    stroke(svg, path(a, s), "var(--text-secondary)", st.treat === "smooth" ? 2.4 : 1.4);
    if (note) [[PEAK, "山", -1], [VALLEY, "谷", 1]].forEach(function (m) {
      var c = Math.round(m[0] * (N - 1)), best = c;
      for (var i = c - 4; i <= c + 4; i++) if ((a[i] - a[best]) * m[2] < 0) best = i;
      var x = s.x(best), y = s.y(a[best]);
      el("circle", { cx: x, cy: y, r: 6, style: "fill:none;stroke:var(--series-8);stroke-width:2.5" }, svg);
      text(svg, x + 12, Math.max(18, Math.min(H - 8, y + 5)), m[1], "start", "primary", 15).style.cssText += ";font-weight:700;paint-order:stroke;stroke:var(--surface-page);stroke-width:4px";
    });
    var cur = el("line", { y1: PAD, y2: H - PAD, style: "stroke:var(--text-muted);opacity:0" }, svg), at = Math.round(PEAK * (N - 1));
    function show(e, i) {
      at = Math.max(0, Math.min(N - 1, i));
      cur.setAttribute("x1", s.x(at)); cur.setAttribute("x2", s.x(at)); cur.style.opacity = "1";
      showTip(e, svg, "左から " + (at + 1) + " 番目の値<br>表示中の線：<b>" + a[at].toFixed(2) + "</b><br>ノイズを足す前：" + SIGNAL[at].toFixed(2));
    }
    function hide() { cur.style.opacity = "0"; hideTip(); }
    svg.addEventListener("mousemove", function (e) {
      var r = svg.getBoundingClientRect();
      show(e, Math.round(((e.clientX - r.left) * W / r.width - PAD) / (W - 2 * PAD) * (N - 1)));
    });
    svg.addEventListener("mouseleave", hide);
    svg.addEventListener("blur", hide);
    svg.addEventListener("focus", function (e) { show(e, at); });
    svg.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" ? 2 : e.key === "ArrowLeft" ? -2 : 0;
      if (d) { e.preventDefault(); show(e, at + d); }
    });
    var det = document.createElement("details");
    det.innerHTML = '<summary>表で見る</summary><table><caption>山の高さ（傾向の線から測った高さ。ノイズを足す前の山を 100% とする）</caption><thead><tr><th>追加したノイズ</th><th class="num">そのまま表示</th><th class="num">強くならす</th></tr></thead><tbody>' +
      LEVELS.map(function (l) { var b = series(l[2]); return "<tr><td>" + l[1] + '</td><td class="num">' + Math.round(peakRatio(b) * 100) + '%</td><td class="num">' + Math.round(peakRatio(smooth(b, 14)) * 100) + "%</td></tr>"; }).join("") + "</tbody></table>";
    root.appendChild(det);
  }

  function renderCount() {
    var rows = st.split === "noise" ? BY_NOISE : st.split === "data" ? BY_DATA : TOTAL;
    var sum = function (r) { return r[1] + r[2] + r[3] + r[4]; }, pc = function (r, k) { return Math.round(r[k + 1] / sum(r) * 100); };
    div("vs-head", { all: "全体では、全てを写した絵が 64% を占める",
      noise: "傾向のみ残した絵は、ノイズの追加なしの 4 枚から 5 dB の 10 枚に増える",
      data: "型の割合は、データの種類によっても変わる" }[st.split], root);
    var L = W > 480 ? 124 : 100, R = 6, RH = 32, T = 8, h = T + rows.length * RH + 24;
    var svg = el("svg", { class: "vs-svg", viewBox: "0 0 " + W + " " + h, role: "group", "aria-label": "描き方の型の割合を示す帯グラフ" }, root);
    var x = function (v) { return L + v * (W - L - R); };
    [0, 0.5, 1].forEach(function (v) { text(svg, x(v), h - 6, v * 100 + "%", v === 1 ? "end" : "middle", "muted", 11); });
    rows.forEach(function (r, i) {
      var y = T + i * RH, acc = 0;
      text(svg, L - 8, y + 16, r[0], "end", "primary", W > 480 ? 12 : 10.5);
      ORDER.forEach(function (k, j) {
        var n = r[j + 1];
        if (!n) return;
        var x0 = x(acc / sum(r)), x1 = x((acc + n) / sum(r)), html = "<b>" + r[0] + "</b><br>" + TYPES[k].name + "：" + n + " 枚／" + sum(r) + " 枚（" + pc(r, j) + "%）";
        acc += n;
        var b = el("rect", { x: x0 + 1, y: y, width: Math.max(1, x1 - x0 - 2), height: RH - 9, rx: 3, tabindex: "0", role: "img", "aria-label": html.replace(/<[^>]+>/g, " "), style: "fill:" + TYPES[k].c }, svg);
        ["mousemove", "focus"].forEach(function (ev) { b.addEventListener(ev, function (e) { showTip(e, b, html); }); });
        ["mouseleave", "blur"].forEach(function (ev) { b.addEventListener(ev, hideTip); });
        if (k !== "A" && x1 - x0 > 20) { // pill keeps the count readable on every fill
          var cx = (x0 + x1) / 2;
          el("rect", { x: cx - (n > 99 ? 14 : 10), y: y + 4, width: n > 99 ? 28 : 20, height: 15, rx: 4, style: "fill:var(--surface-1);pointer-events:none" }, svg);
          text(svg, cx, y + 15.5, n, "middle", "primary", 11).style.pointerEvents = "none";
        }
      });
    });
    div("vs-legend", ORDER.map(function (k) { return '<span><i style="background:' + TYPES[k].c + '"></i>' + TYPES[k].name + "（" + TYPES[k].ja + "）</span>"; }).join(""), root);
    var det = document.createElement("details");
    det.innerHTML = "<summary>表で見る</summary><table><caption>描き方の型ごとの枚数。出典：論文の Fig. 9(c)・Fig. 9(d)</caption><thead><tr><th>区分</th>" + ORDER.map(function (k) { return '<th class="num">' + TYPES[k].name + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) { return "<tr><td>" + r[0] + "</td>" + r.slice(1).map(function (v) { return '<td class="num">' + v + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
    root.appendChild(det);
  }

  function render() {
    hideTip();
    root.innerHTML = "";
    W = Math.max(260, Math.min(700, root.clientWidth || 640)); // draw at the display width so text stays legible on phones
    var c = div("vs-controls", "", root), lv = LEVELS.map(function (l) { return [l[0], l[1]]; });
    seg("view", "見る内容", [["draw", "描いてみる"], ["show", "見せ方を変える"], ["count", "論文の集計"]], c);
    if (st.view === "count") {
      seg("split", "見せ方", [["all", "全体のみ"], ["noise", "ノイズの強さで分ける"], ["data", "データの種類で分ける"]], c);
      renderCount();
      return;
    }
    seg("level", "追加するノイズ（右ほど強い）", lv, c);
    if (st.view === "draw") {
      seg("over", "重ねる線", [["mine", "自分の線"], ["R", "Replicator"], ["T", "Trend Keeper"], ["D", "De-noiser"]], c);
      renderDraw();
    } else {
      seg("treat", "見せ方", [["raw", "そのまま"], ["smooth", "強くならす"], ["note", "山と谷に印を付ける"]], c);
      renderShow();
    }
  }
  render();
  var last = root.clientWidth;
  addEventListener("resize", function () {
    if (root.clientWidth !== last) { last = root.clientWidth; render(); }
  });
})();
