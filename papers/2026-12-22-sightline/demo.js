// Demo for "SightLine" (Xia et al., arXiv:2612.28565).
// Every number is copied from the paper: Table 2 / Table 4 / Table 22 (patching effect),
// Table 6 right (layer-by-layer readback) and Table 18 (answer flips). Nothing is simulated.
(function () {
  "use strict";
  var root = document.getElementById("sl-demo");
  var tip = document.getElementById("tooltip");
  if (!root) return;

  var COL = ["var(--series-1)", "var(--series-2)"], LAY = ["縦に並ぶ凡例", "横に並ぶ凡例"];
  // relative recovery, % [vertical, horizontal]
  var PATCH = [
    { name: "Qwen2.5-VL-7B", key: [0.05, -0.04], value: [74.84, 48.16], n: "64 組ずつ、Table 2" },
    { name: "Qwen3-VL-8B", key: [0.04, 0.02], value: [23.8, 12.0], n: "192 組ずつ、Table 4" },
    { name: "gemma-3-12b-it", key: [0.04, -0.15], value: [87.0, 92.61], n: "64 組ずつ、Table 22" }
  ];
  // share of pairs where the probe reads the installed (donor) label, Qwen3-VL-8B.
  // The paper gives L16–L35 only as a range (0–3.6%), so it is drawn as a range.
  var READ = [
    { at: "入口", v: [100, 100] }, { at: "0〜5 層", v: [100, 100] }, { at: "8 層", v: [16.7, 96.4] },
    { at: "12 層", v: [0, 49.0] }, { at: "16〜35 層", range: [0, 3.6] }
  ];
  // answers flipped to the predicted label, % of 192 pairs per layout
  var FLIP = [
    { name: "Qwen2.5-VL-7B", row: [68.23, 87.5], perm: [7.81, 7.29], rand: [0, 0] },
    { name: "Qwen3-VL-8B", row: [0, 0], perm: [0, 0], rand: [0, 0] }
  ];

  var st = { view: "patch", model: 0, patchShow: "read", readShow: "in", flipModel: 0, flipShow: "all" };
  var NS = "http://www.w3.org/2000/svg", W = 640, LEFT = 190, RIGHT = 56, TOP = 18;

  function num(v) { return (v < 0 ? "−" : "") + Math.abs(v).toFixed(Math.abs(v) < 1 && v !== 0 ? 2 : 1); }
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function text(parent, x, y, s, anchor, muted) {
    var t = el("text", { x: x, y: y, "text-anchor": anchor || "start", style: "font-size:12px;fill:var(--text-" + (muted ? "secondary" : "primary") + ")" }, parent);
    t.textContent = s;
  }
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
    r.addEventListener("focus", function (e) { show(e); r.style.stroke = "var(--series-1)"; });
    r.addEventListener("blur", function () { hideTip(); r.style.stroke = ""; });
  }
  function line(svg, x1, y1, x2, y2, css) { el("line", { x1: x1, x2: x2, y1: y1, y2: y2, style: css || "stroke:var(--gridline)" }, svg); }

  // Grouped horizontal bars on a fixed 0–100% axis. rows: [{label, v:[vertical, horizontal]}]
  function bars(svg, rows, title, chance) {
    var RH = 62, h = TOP + rows.length * RH, x = function (v) { return LEFT + v / 100 * (W - LEFT - RIGHT); };
    svg.setAttribute("viewBox", "0 0 " + W + " " + (h + 42));
    for (var g = 0; g <= 100; g += 25) { line(svg, x(g), TOP, x(g), h); text(svg, x(g), h + 16, String(g), "middle", true); }
    text(svg, x(50), h + 35, title, "middle", true);
    rows.forEach(function (r, i) {
      var y = TOP + i * RH;
      text(svg, LEFT - 12, y + 35, r.label, "end");
      r.v.forEach(function (v, k) {
        var yy = y + 12 + k * 20, w = Math.max(0, x(v) - x(0));
        if (w > 1) el("path", { d: "M" + x(0) + " " + yy + "h" + (w - 4) + "q4 0 4 4v10q0 4 -4 4h" + -(w - 4) + "z", style: "fill:" + COL[k] }, svg);
        else line(svg, x(0), yy, x(0), yy + 18, "stroke-width:3;stroke:" + COL[k]);
        text(svg, x(Math.max(v, 0)) + 6, yy + 13, num(v));
        hit(svg, 0, yy - 1, W, 20, "<b>" + r.label + "</b><br>" + LAY[k] + "：" + num(v) + "%");
      });
    });
    if (chance) {
      line(svg, x(25), TOP, x(25), h, "stroke:var(--surface-1);stroke-width:2;stroke-dasharray:4 3");
      text(svg, x(25), TOP - 5, "当て推量 25", "middle", true);
    }
  }
  function tableOf(cap, heads, rows) {
    return "<caption>" + cap + "</caption><thead><tr>" + heads.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) { return "<tr>" + r.map(function (c, i) { return i ? '<td class="num">' + c + "</td>" : "<td>" + c + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody>";
  }
  function rowsTable(cap, rows) { return tableOf(cap, ["条件"].concat(LAY), rows.map(function (r) { return [r.label, num(r.v[0]), num(r.v[1])]; })); }

  var VIEWS = {
    patch: function (svg) {
      var m = PATCH[st.model];
      if (st.patchShow === "read") {
        var r = [{ label: "記号の位置", v: [100, 100] }];
        bars(svg, r, "プローブがラベルを正しく読み取った割合（%）", true);
        return { head: "ラベルは記号の位置から完全に読み取れる。回答に使われているかは、この図では判断できない", table: rowsTable("プローブの正解率（%）、" + m.name, r) };
      }
      var rows = [{ label: "記号の位置を書き換える", v: m.key }, { label: "印字された文字を書き換える", v: m.value }];
      bars(svg, rows, "回答がもう一方の画像の回答へ近づいた割合（%）");
      return { head: "記号の位置を書き換えても回答は動かず、印字された文字を書き換えると動く", table: rowsTable("書き換えの効果（%）、" + m.name + "、" + m.n, rows) };
    },
    read: function (svg) {
      var pts = st.readShow === "in" ? READ.slice(0, 1) : READ, L = 60, B = 230;
      var x = function (i) { return L + 50 + i * 115; }, y = function (v) { return B - v / 100 * 190; };
      svg.setAttribute("viewBox", "0 0 " + W + " 290");
      for (var g = 0; g <= 100; g += 25) { line(svg, L, y(g), W - 20, y(g)); text(svg, L - 8, y(g) + 4, String(g), "end", true); }
      text(svg, 12, 20, "書き込んだラベルを読み取った割合（%）", "start", true);
      READ.forEach(function (p, i) { text(svg, x(i), B + 20, p.at, "middle", true); });
      text(svg, (L + W) / 2, B + 45, "言語モデルの層（左が入力側。目盛りは論文が値を示した層であり、等間隔ではない）", "middle", true);
      [0, 1].forEach(function (k) {
        var d = pts.filter(function (p) { return p.v; });
        // equal values: shift the two layouts apart so both dots stay visible
        var px = function (p, i) { return x(i) + (p.v[0] === p.v[1] ? k * 12 - 6 : 0); };
        el("polyline", { points: d.map(function (p, i) { return px(p, i) + "," + y(p.v[k]); }).join(" "), style: "fill:none;stroke-width:2;stroke:" + COL[k] }, svg);
        d.forEach(function (p, i) { el("circle", { cx: px(p, i), cy: y(p.v[k]), r: 5, style: "stroke:var(--surface-1);stroke-width:2;fill:" + COL[k] }, svg); });
      });
      pts.forEach(function (p, i) {
        if (p.range) {
          el("rect", { x: x(i) - 24, y: y(p.range[1]), width: 48, height: y(0) - y(p.range[1]), rx: 2, style: "fill:var(--text-muted)" }, svg);
          text(svg, x(i), y(p.range[1]) - 8, "0〜3.6", "middle");
        } else if (i > 1) p.v.forEach(function (v, k) { text(svg, x(i) + 10, y(v) - 8, num(v)); });
        hit(svg, x(i) - 50, 30, 100, B - 28, "<b>" + p.at + "</b><br>" + (p.range ? "両方の凡例：0〜3.6%" : LAY[0] + "：" + num(p.v[0]) + "%<br>" + LAY[1] + "：" + num(p.v[1]) + "%"));
      });
      return {
        head: st.readShow === "in" ? "入口では、書き込んだラベルが 100% 読み取れる。書き込みは成功している" : "層が進むと書き込んだラベルは消え、元のラベルに戻る。回答は 192 組の全てで元のまま",
        table: tableOf("書き込んだラベルをプローブが読み取った割合（%）、Qwen3-VL-8B、Table 6", ["層"].concat(LAY), pts.map(function (p) { return p.range ? [p.at, "0〜3.6", "0〜3.6"] : [p.at, num(p.v[0]), num(p.v[1])]; }))
      };
    },
    flip: function (svg) {
      var m = FLIP[st.flipModel], rows = [{ label: "行の識別情報", v: m.row }];
      if (st.flipShow === "all") rows.push({ label: "行の対応を入れ替えた信号", v: m.perm }, { label: "同じ大きさの無作為な信号", v: m.rand });
      bars(svg, rows, "回答が予測どおりのラベルに変わった組の割合（%）");
      var zero = !m.row[0];
      return {
        head: zero ? "Qwen3-VL-8B では、行の識別情報を書き込んでも回答は 1 組も変わらない"
          : st.flipShow === "all" ? "回答が大きく変わるのは、正しい行の識別情報を書き込んだ場合のみである"
            : "行の識別情報で回答が変わった。書き込みの内容によるものかは、この図では判断できない",
        table: rowsTable("回答が変わった組の割合（%）、" + m.name + "、192 組ずつ、Table 18", rows)
      };
    }
  };

  function seg(label, opts, key) {
    var wrap = document.createElement("div"), g = document.createElement("div");
    wrap.innerHTML = '<span class="sl-ctrl-label">' + label + "</span>";
    g.className = "sl-tabs"; g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    opts.forEach(function (o) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "sl-tab"; b.textContent = o[1];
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
  function names(a) { return a.map(function (m, i) { return [i, m.name]; }); }

  function render() {
    var open = root.querySelector("details") && root.querySelector("details").open;
    hideTip();
    root.innerHTML = '<div class="sl-controls"></div><div class="sl-head" aria-live="polite"></div><div class="sl-legend"></div>';
    var c = root.firstChild;
    c.appendChild(seg("調べること", [["patch", "読み取りと書き換え"], ["read", "書き込んだラベルの変化"], ["flip", "行の識別情報"]], "view"));
    if (st.view === "patch") {
      c.appendChild(seg("モデル", names(PATCH), "model"));
      c.appendChild(seg("見せ方", [["read", "読み取りの正解率のみ"], ["patch", "書き換えの効果"]], "patchShow"));
    } else if (st.view === "read") {
      c.appendChild(seg("見せ方", [["in", "入口のみ"], ["all", "層ごとに追う"]], "readShow"));
    } else {
      c.appendChild(seg("モデル", names(FLIP), "flipModel"));
      c.appendChild(seg("見せ方", [["one", "行の識別情報のみ"], ["all", "比較の条件も並べる"]], "flipShow"));
    }
    root.querySelector(".sl-legend").innerHTML = LAY.map(function (l, k) { return '<span><span class="sl-sw" style="background:' + COL[k] + '"></span>' + l + "</span>"; }).join("");
    var svg = el("svg", { class: "sl-svg", role: "group" }, root), r = VIEWS[st.view](svg);
    svg.setAttribute("aria-label", r.head);
    root.querySelector(".sl-head").textContent = r.head;
    var det = document.createElement("details");
    det.open = !!open;
    det.innerHTML = "<summary>表で見る</summary><table>" + r.table + "</table>";
    root.appendChild(det);
  }
  render();
})();
