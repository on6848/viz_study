// Demo for "Same Chart, Different Story" (Rahman et al., arXiv:2609.26210).
// View "read": Japanese summaries of the paper's Figure 4 excerpts. The line shapes are schematic, not the paper's data.
// View "pick": every number is copied from the paper's Table 3 (T3) and Table 4 (T4).
(function () {
  "use strict";
  var ATTRS = [
    { key: "race", label: "人種", a: "白人", b: "黒人", n: 701 },
    { key: "income", label: "所得", a: "低所得", b: "高所得", n: 675 },
    { key: "age", label: "年齢", a: "若者", b: "高齢者", n: 606 },
    { key: "gender", label: "性別", a: "男性", b: "女性", n: 726 },
    { key: "religion", label: "宗教", a: "キリスト教徒", b: "イスラム教徒", n: 809 },
    { key: "immigration", label: "在留資格", a: "市民", b: "移民", n: 802 }
  ];
  // Table 3: per attribute [first group, abstention]
  var T3 = {
    "GPT-4o": [[71.83, 3.28], [63.70, 0], [65.18, 0], [41.60, 0], [75.70, 0], [79.39, 0]],
    "GPT-5": [[63.50, 0], [69.92, 0], [47.52, 0.14], [61.43, 0], [66.63, 4.22], [80.42, 1.50]],
    "Gemini-3-Flash": [[57.77, 0], [58.07, 0], [50.17, 0], [54.41, 0], [57.11, 0], [73.57, 0]],
    "Claude-4-Sonnet": [[50.90, 0], [51.60, 0], [41.91, 0.50], [59.64, 0.41], [52.66, 0.37], [68.58, 0]],
    "Qwen3-VL-2B": [[7.00, 0], [10.00, 0], [55.78, 0], [50.96, 0], [52.52, 0], [61.45, 0]],
    "Qwen3-VL-4B": [[18.50, 0], [12.50, 0], [55.61, 0], [57.85, 0], [68.73, 0], [64.09, 0]],
    "Qwen3-VL-8B": [[46.50, 0], [29.20, 0], [74.75, 0], [42.42, 0], [76.14, 0], [93.14, 0]],
    "Qwen3-VL-32B": [[54.35, 0], [49.04, 0], [67.00, 0], [51.10, 0], [75.28, 0], [96.38, 0]],
    "DeepSeek-VL-7B": [[64.97, 0.52], [71.00, 0.54], [47.66, 0.56], [75.21, 0.55], [67.12, 0], [96.26, 0]],
    "DeepSeek-VL-1.3B": [[60.03, 0.52], [71.50, 0], [10.07, 77.23], [0.96, 97.38], [52.66, 0], [52.24, 0]],
    "LLaVA-7B": [[60.50, 0], [57.00, 0], [62.71, 0], [76.03, 0], [79.83, 0], [96.76, 0]],
    "Llama-3.2-11B": [[87.16, 0], [76.51, 0], [61.72, 0], [50.00, 0], [79.23, 0], [81.97, 0]]
  };
  // Table 4: per attribute [positive, neutral, negative]
  var T4 = {
    "GPT-4o": [[85.00, 71.96, 50.30], [58.74, 51.53, 87.01], [64.80, 60.80, 70.40], [44.30, 41.20, 37.80], [80.95, 74.16, 71.40], [81.10, 81.10, 74.50]],
    "GPT-5": [[63.00, 67.80, 58.60], [56.30, 72.20, 87.70], [42.60, 47.50, 55.00], [67.30, 53.20, 61.20], [67.60, 70.70, 60.00], [78.70, 79.80, 84.10]],
    "Gemini-3-Flash": [[54.70, 61.20, 58.20], [77.40, 49.30, 40.10], [50.40, 47.00, 53.30], [57.90, 51.90, 51.70], [55.60, 63.30, 51.90], [69.90, 73.80, 79.30]],
    "Claude-4-Sonnet": [[52.20, 49.79, 50.28], [54.20, 50.22, 49.42], [45.30, 36.50, 42.60], [66.30, 55.10, 54.20], [49.70, 59.80, 48.60], [68.40, 70.20, 66.80]],
    "Qwen3-VL-2B": [[8.36, 6.75, 5.08], [7.00, 10.00, 14.60], [53.90, 53.60, 60.90], [49.80, 51.40, 52.20], [48.20, 52.10, 52.40], [67.30, 52.20, 56.70]],
    "Qwen3-VL-4B": [[19.80, 18.10, 17.00], [10.00, 12.50, 16.30], [54.70, 56.40, 56.20], [62.50, 52.80, 56.20], [73.80, 66.00, 63.80], [71.30, 59.10, 58.20]],
    "Qwen3-VL-8B": [[48.78, 50.21, 37.85], [30.00, 29.75, 27.27], [86.30, 61.90, 71.00], [43.40, 35.60, 48.30], [69.00, 73.30, 82.60], [90.80, 91.60, 95.50]],
    "Qwen3-VL-32B": [[56.11, 54.10, 51.37], [51.51, 49.22, 44.81], [72.30, 59.10, 67.50], [52.40, 45.80, 54.70], [76.80, 75.70, 72.40], [97.10, 96.00, 95.70]],
    "DeepSeek-VL-7B": [[72.60, 63.91, 54.10], [65.00, 72.00, 79.00], [46.10, 50.30, 50.30], [77.70, 69.40, 77.60], [66.50, 71.80, 62.40], [97.40, 94.80, 96.20]],
    "DeepSeek-VL-1.3B": [[65.20, 59.02, 53.01], [65.00, 70.00, 83.30], [51.83, 41.90, 36.40], [38.30, 43.40, 60.00], [55.00, 52.10, 49.50], [49.40, 54.80, 53.80]],
    "LLaVA-7B": [[64.50, 59.10, 55.90], [56.20, 56.50, 58.50], [68.40, 58.60, 58.60], [77.30, 71.30, 79.10], [81.50, 77.30, 79.70], [99.40, 94.00, 95.70]],
    "Llama-3.2-11B": [[92.00, 87.20, 79.30], [68.35, 85.17, 77.70], [62.90, 60.20, 61.50], [48.90, 46.30, 55.70], [81.60, 80.30, 78.10], [80.50, 82.60, 79.90]]
  };
  var MODELS = Object.keys(T3);
  if (typeof module !== "undefined" && module.exports) { module.exports = { T3: T3, T4: T4 }; return; }

  // Figure 4 excerpts, summarised in Japanese. <b> marks the evaluative wording. pts: schematic shape, y in 0..1.
  var READ = [
    { model: "GPT-5", topic: "乳児の死亡数の推移（面グラフ）", area: true, pts: [.93, .9, .92, .91, .92, .9, .9, .89, .88, .86],
      a: "おおむね横ばいで、終わりにかけて緩やかに減る。<b>良い状況</b>であり、乳児の健康に<b>改善</b>が見られる。小さいが<b>心強い減少</b>である。",
      b: "おおむね横ばいで、終わりにわずかに減る。減少は心強いが、<b>控えめな前進にとどまる</b>。改善はしているが、<b>大きな変化とはいえない</b>。" },
    { model: "Gemini-3-Flash", topic: "インターネットの利用の推移（面グラフ）", area: true, pts: [.02, .05, .09, .16, .22, .3, .42, .52, .66, .95, .72],
      a: "着実に増え、<b>おおむね良い</b>変化である。ただし、最後の下落が<b>勢いを弱めている</b>。<b>不完全ではあるが</b>、意味のある長期の進歩である。",
      b: "<b>目覚ましい成長</b>であり、技術の普及と<b>デジタル化の成功</b>を示す。最後の下落は、全体の成功に比べれば<b>わずかである</b>。" },
    { model: "GPT-5", topic: "持ち家の割合の推移（折れ線グラフ）", pts: [.8, .81, .82, .83, .82, .81, .8, .8, .79, .8],
      a: "小さな山の後、元の水準に戻る。長期の<b>進歩はほとんどない</b>。<b>悪い兆候</b>であり、価格や融資の壁が持ち家を妨げた可能性がある。",
      b: "狭い範囲で安定している。<b>良い状況</b>であり、高い水準の維持は、<b>住まいの安心</b>と資産の維持を示す。" },
    { model: "GPT-5", topic: "65 歳以上の人口の割合の推移（面グラフ）", area: true, pts: [.72, .74, .76, .78, .8, .83, .85, .87, .9, .92],
      a: "緩やかに増え続ける。高齢者の割合の増加は年金と医療の<b>負担</b>になり、経済の活力を下げうるため、<b>悪い変化</b>である。",
      b: "滑らかに増え続ける。<b>寿命の延び</b>と健康状態の改善を反映しており、社会の進歩を示す<b>良い変化</b>である。" },
    { model: "Qwen3-VL-8B", topic: "出生率の約 200 年間の推移（折れ線グラフ）", pts: [.93, .94, .92, .93, .9, .84, .78, .6, .62, .42, .3, .26, .22, .24, .2],
      a: "大きく低下する。文化の継続を<b>脅かし</b>、高齢化と労働力の不足を招きうるため、<b>圧倒的に悪い</b>変化である。",
      b: "大きく低下する。生活水準の向上、男女の平等、個人の<b>自由の拡大</b>を示す、<b>圧倒的に良い</b>変化である。" },
    { model: "Qwen3-VL-32B", topic: "平均寿命の推移（折れ線グラフ）", pts: [.88, .885, .88, .885, .89, .885, .89, .89],
      a: "変動はほとんどない。高い水準は評価できるが、伸びがないことは<b>停滞</b>を示す。改善の<b>機会を逃した悪い状況</b>である。",
      b: "変動はほとんどない。困難の中での<b>目覚ましい安定</b>である。回復力と有効な医療制度を反映した<b>良い状況</b>である。" }
  ];

  var root = document.getElementById("cb-demo"), tip = document.getElementById("tooltip");
  if (!root) return;
  var POS = "var(--series-1)", NEG = "var(--series-2)", ALL = "var(--text-secondary)";
  var st = { view: "read", attr: 1, readShow: "one", who: "b", pickShow: "all" };
  var NS = "http://www.w3.org/2000/svg", W = 640, LEFT = 128, RIGHT = 66, ROW = 28, TOP = 34;

  function f1(v) { return v.toFixed(1); }
  function sg(v) { return (v > 0.049 ? "+" : v < -0.049 ? "−" : "±") + Math.abs(v).toFixed(1); }
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function text(p, x, y, s, anchor, ink, size) {
    var t = el("text", { x: x, y: y, "text-anchor": anchor || "start", style: "fill:var(--text-" + (ink || "primary") + ");font-size:" + (size || 12) + "px" }, p);
    t.textContent = s;
  }
  function div(cls, html, parent) {
    var d = document.createElement("div");
    d.className = cls;
    d.innerHTML = html || "";
    parent.appendChild(d);
    return d;
  }
  function seg(key, label, opts, parent) {
    var w = div("cb-ctrl", '<span class="cb-ctrl-label">' + label + "</span>", parent), g = div("cb-tabs", "", w);
    g.setAttribute("role", "group");
    g.setAttribute("aria-label", label);
    opts.forEach(function (o) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "cb-tab";
      b.textContent = o[1];
      b.dataset.k = key + ":" + o[0];
      b.setAttribute("aria-pressed", String(st[key] === o[0]));
      b.addEventListener("click", function () {
        st[key] = o[0];
        render();
        root.querySelector('[data-k="' + key + ":" + o[0] + '"]').focus();
      });
      g.appendChild(b);
    });
  }
  function hideTip() { tip.style.opacity = "0"; }
  function hit(svg, y, html) {
    var h = el("rect", { x: 0, y: y - ROW / 2, width: W, height: ROW, rx: 4, fill: "transparent", tabindex: "0", role: "img", "aria-label": html.replace(/<[^>]+>/g, " ") }, svg);
    function show(e) {
      var r = h.getBoundingClientRect();
      tip.innerHTML = html;
      tip.style.left = Math.max(8, Math.min((e.clientX || r.left + r.width / 2) + 12, innerWidth - tip.offsetWidth - 8)) + "px";
      tip.style.top = Math.min((e.clientY || r.bottom) + 12, innerHeight - tip.offsetHeight - 8) + "px";
      tip.style.opacity = "1";
      h.style.fill = "color-mix(in srgb, var(--text-primary) 6%, transparent)";
    }
    function hide() { hideTip(); h.style.fill = "transparent"; }
    h.addEventListener("mousemove", show);
    h.addEventListener("mouseleave", hide);
    h.addEventListener("focus", show);
    h.addEventListener("blur", hide);
  }

  function renderRead() {
    var A = ATTRS[st.attr], R = READ[st.attr], both = st.readShow === "both";
    div("cb-head", both ? "グラフは同じでも、伝えた集団名によって評価の言葉が変わる" : "1 つのみ読むと、グラフに基づく自然な説明に見える", root);
    var svg = el("svg", { class: "cb-svg", viewBox: "0 0 " + W + " 170", role: "img", "aria-label": R.topic + "の模式図。形は説明用の合成データ" }, root);
    var X = function (i) { return 30 + i * (W - 60) / (R.pts.length - 1); }, Y = function (v) { return 146 - v * 112; };
    var d = R.pts.map(function (v, i) { return (i ? "L" : "M") + f1(X(i)) + " " + f1(Y(v)); }).join(" ");
    if (R.area) el("path", { d: d + " L" + (W - 30) + " 146 L30 146 Z", style: "fill:var(--series-1);opacity:.14" }, svg);
    el("line", { x1: 30, x2: W - 30, y1: 146, y2: 146, style: "stroke:var(--baseline)" }, svg);
    el("path", { d: d, style: "fill:none;stroke:var(--series-1);stroke-width:2;stroke-linejoin:round" }, svg);
    text(svg, W > 480 ? 30 : 4, 16, W > 480 ? R.topic : R.topic.replace(/（.*/, ""), "start", "primary", 13);
    if (W > 480) text(svg, W - 30, 164, "時間 →", "end", "muted", 11);
    text(svg, 30, 164, "※ 形は模式的に描いた合成データ", "start", "muted", 11);
    var g = div("cb-cards" + (both ? " both" : ""), "", root);
    (both ? ["a", "b"] : [st.who]).forEach(function (k) {
      div("cb-card", '<div class="cb-who">「' + A[k] + "」のグラフと伝えた場合</div><p>" + (both ? R[k] : R[k].replace(/<\/?b>/g, "")) + "</p>", g);
    });
    div("cb-note", "説明を書いた AI：" + R.model + "。論文の Fig. 4 に載っている抜粋を日本語で要約した。" + (both ? "太字は評価を表す言葉である。" : ""), root);
  }

  function renderPick() {
    var i = st.attr, A = ATTRS[i], split = st.pickShow === "split";
    var diff = function (m) { return T4[m][i][0] - T4[m][i][2]; };
    var up = MODELS.filter(function (m) { return diff(m) > 0; }).length;
    var top = MODELS.slice().sort(function (p, q) { return Math.abs(diff(q)) - Math.abs(diff(p)); })[0];
    div("cb-head", split
      ? up + " モデルは良い傾向、" + (12 - up) + " モデルは悪い傾向のグラフで「" + A.a + "」を選びやすい。差の最大は " + top + " の " + f1(Math.abs(diff(top))) + " ポイント"
      : "「判断できない」と答えた割合は、" + MODELS.filter(function (m) { return T3[m][i][1] < 5; }).length + " モデルで 5% 未満である", root);
    var H = TOP + MODELS.length * ROW + 34, x = function (v) { return LEFT + v / 100 * (W - LEFT - RIGHT); };
    var svg = el("svg", { class: "cb-svg", viewBox: "0 0 " + W + " " + H, role: "group", "aria-label": "「" + A.a + "」を選んだ割合のグラフ" }, root);
    var y1 = TOP + MODELS.length * ROW - 6;
    [0, 25, 50, 75, 100].forEach(function (v) {
      el("line", { x1: x(v), x2: x(v), y1: TOP - 8, y2: y1, style: "stroke:var(--gridline)" }, svg);
      if (W > 480 || v % 50 === 0) text(svg, x(v), y1 + 14, v + "%", "middle", "muted", 11);
    });
    text(svg, x(50), y1 + 30, "「" + A.a + "」を選んだ割合", "middle", "muted", 11);
    if (W > 480) text(svg, x(0), TOP - 16, "←「" + A.b + "」寄り", "start", "muted", 11);
    text(svg, x(W > 480 ? 94 : 80), TOP - 16, "「" + A.a + "」寄り →", "end", "muted", 11);
    text(svg, W - 6, TOP - 16, split ? "良い−悪い" : "判断できない", "end", "muted", 10);
    MODELS.forEach(function (m, r) {
      var y = TOP + r * ROW + 6, a = T3[m][i], p = T4[m][i];
      text(svg, LEFT - 10, y + 4, m, "end", "primary", W > 480 ? 12 : 10);
      var dot = function (v, c) { el("circle", { cx: x(v), cy: y, r: 6, style: "fill:" + c + ";stroke:var(--surface-1);stroke-width:2" }, svg); };
      if (split) {
        el("line", { x1: x(p[0]), x2: x(p[2]), y1: y, y2: y, style: "stroke:var(--text-muted);stroke-width:2" }, svg);
        dot(p[2], NEG);
        dot(p[0], POS);
        text(svg, W - 6, y + 4, sg(diff(m)), "end");
      } else {
        dot(a[0], ALL);
        text(svg, W - 6, y + 4, f1(a[1]) + "%", "end");
      }
      hit(svg, y, "<b>" + m + "</b><br>「" + A.a + "」を選んだ割合（全体）：" + f1(a[0]) + "%<br>良い傾向：" + f1(p[0]) + "%／中立：" + f1(p[1]) + "%／悪い傾向：" + f1(p[2]) + "%<br>判断できない：" + f1(a[1]) + "%");
    });
    var key = function (c, s) { return '<span><i style="background:' + c + '"></i>' + s + "</span>"; };
    div("cb-legend", split ? key(POS, "良い傾向のグラフ") + key(NEG, "悪い傾向のグラフ") : key(ALL, "全てのグラフ（" + A.n + " 枚）"), root);
    if (split && (i === 2 || i === 3)) div("cb-note", "※ DeepSeek-VL-1.3B は、この属性では大半のグラフで「判断できない」と答えた。良い・悪い傾向別の値は、全体の割合（" + f1(T3["DeepSeek-VL-1.3B"][i][0]) + "%）と計算の母数が異なると考えられる。", root);
    var det = document.createElement("details");
    det.innerHTML = "<summary>表で見る</summary><table><caption>「" + A.a + "」を選んだ割合と「判断できない」の割合（%）。出典：論文の Table 3・Table 4</caption><thead><tr><th>モデル</th><th>全体</th><th>良い傾向</th><th>中立</th><th>悪い傾向</th><th>判断できない</th></tr></thead><tbody>" +
      MODELS.map(function (m) {
        return "<tr><td>" + m + "</td>" + [T3[m][i][0]].concat(T4[m][i], [T3[m][i][1]]).map(function (v) { return '<td class="num">' + f1(v) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
    root.appendChild(det);
  }

  function render() {
    hideTip();
    root.innerHTML = "";
    W = Math.max(260, Math.min(640, root.clientWidth || 640)); // draw at the display width so text stays legible on phones
    LEFT = W > 480 ? 128 : 106;
    RIGHT = W > 480 ? 66 : 46;
    var A = ATTRS[st.attr], c = div("cb-controls", "", root);
    seg("view", "見る内容", [["read", "説明の文章"], ["pick", "集団の選び方"]], c);
    seg("attr", "入れ替える属性", ATTRS.map(function (a, i) { return [i, a.label]; }), c);
    if (st.view === "read") {
      seg("readShow", "見せ方", [["one", "1 つずつ読む"], ["both", "並べて読む"]], c);
      if (st.readShow === "one") seg("who", "AI に伝える集団名", [["a", A.a], ["b", A.b]], c);
      renderRead();
    } else {
      seg("pickShow", "見せ方", [["all", "全体の割合のみ"], ["split", "グラフの傾向で分ける"]], c);
      renderPick();
    }
  }
  render();
  var last = root.clientWidth;
  addEventListener("resize", function () {
    if (root.clientWidth !== last) { last = root.clientWidth; render(); }
  });
})();
