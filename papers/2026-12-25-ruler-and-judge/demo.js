// Demo for "The Ruler and the Judge" (Ghajari et al., arXiv:2612.34382).
// All numbers are copied from the paper: Table 1 (synthetic judges), Table 11
// (ruler audit), Tables 13-15 (infit/outfit) and Tables 16-18 (Stage 3 metrics).
// decide() applies the paper's decision protocol (Figure 2) to those numbers.
(function () {
  "use strict";
  var root = document.getElementById("rj-demo");
  var tip = document.getElementById("tooltip");
  if (!root) return;

  // Table 1: [name, raw rho, nSMF, FSR]
  var SYN = [
    ["人の平均をそのまま使う", 0.980, 0.983, 0.118],
    ["全て 1 点甘くする", 0.966, 0.959, 0.059],
    ["3 段階の点数にまとめる", 0.961, 0.959, 0.059],
    ["同じ AI の文章の間で点数を入れ替える", 0.980, 0.987, 0.118],
    ["無作為な誤差を足す", 0.975, 0.961, 0.353],
    ["差を縮める", 0.875, 0.309, 0.000],
    ["差を広げる", 0.934, 0.725, 0.471],
    ["近い組を離す", 0.912, 0.412, 1.000],
    ["確かな組の順序を逆にする", 0.391, -0.365, 0.235]
  ];
  var SETS = { S: "SummEval（要約）", Z: "HiTZ-BASSE（要約）", H: "HANNA（物語）" };
  var DIMS = { coherence: "一貫性", consistency: "整合性", fluency: "流暢さ", relevance: "関連性", "5w1h": "5W1H", complexity: "複雑さ", empathy: "共感", engagement: "引き込む力", surprise: "意外性" };
  // ratio = Δ95/Spread80, sr = supported resolution, j = judge: [raw ρ, latent ρ, nSMF, FSR, infit, outfit]
  var DATA = {
    "S:coherence": { ratio: 0.11, sr: 0.875, j: { "DeepSeek-v3.2": [0.794, 0.772, 0.346, 0.412, 1.06, 1.033], "Gemma-3-27B": [0.828, 0.826, 0.589, 0.412, 1.054, 1.044], "Llama-3.3-70B": [0.861, 0.833, 0.582, 0.471, 1.066, 1.067], "Qwen3-14B": [0.883, 0.836, 0.684, 0.412, 1.102, 1.084], "Qwen3-Next-80B": [0.758, 0.73, 0.325, 0.529, 1.12, 1.12], "GPT-OSS-120B": [0.846, 0.814, 0.563, 0.353, 1.108, 1.132], "GPT-OSS-20B": [0.814, 0.775, 0.689, 0.118, 1.102, 1.133], "Gemma-3-4B": [0.694, 0.623, 0.392, 0.647, 1.218, 1.25], "Llama-3.2-3B": [0.541, 0.522, 0.378, 0.706, 1.223, 1.251] } },
    "S:consistency": { ratio: 0.333, sr: 0.794, j: { "Gemma-3-27B": [0.944, 0.912, 0.855, 0.308, 0.884, 0.743], "DeepSeek-v3.2": [0.934, 0.941, 0.817, 0.5, 0.863, 0.788], "Llama-3.3-70B": [0.812, 0.77, 0.784, 0.577, 1.005, 1.127], "GPT-OSS-120B": [0.92, 0.914, 0.847, 0.423, 0.938, 1.128], "Qwen3-Next-80B": [0.811, 0.814, 0.766, 0.692, 1.031, 1.201], "GPT-OSS-20B": [0.926, 0.855, 0.803, 0.269, 0.956, 1.34], "Qwen3-14B": [0.87, 0.816, 0.749, 0.692, 1.058, 1.425], "Llama-3.2-3B": [0.841, 0.814, 0.716, 0.615, 1.463, 1.7], "Gemma-3-4B": [0.921, 0.946, 0.855, 0.5, 1.341, 1.74] } },
    "S:fluency": { ratio: 0.295, sr: 0.75, j: { "Gemma-3-27B": [0.644, 0.662, 0.251, 0.667, 1.081, 1.104], "DeepSeek-v3.2": [0.7, 0.706, 0.587, 0.485, 1.092, 1.123], "Llama-3.2-3B": [0.67, 0.637, 0.52, 0.788, 1.198, 1.25], "Gemma-3-4B": [0.817, 0.819, 0.761, 0.515, 1.204, 1.254], "Llama-3.3-70B": [0.484, 0.483, -0.266, 0.606, 1.246, 1.435], "Qwen3-14B": [0.447, 0.429, -0.541, 0.636, 1.31, 1.502], "Qwen3-Next-80B": [0.405, 0.441, 0.055, 0.424, 1.232, 1.556], "GPT-OSS-120B": [0.354, 0.4, -0.648, 0.455, 1.278, 1.781], "GPT-OSS-20B": [0.241, 0.26, -0.901, 0.636, 1.361, 2.019] } },
    "S:relevance": { ratio: 0.157, sr: 0.882, j: { "Gemma-3-27B": [0.897, 0.887, 0.746, 0.375, 0.967, 0.972], "Llama-3.3-70B": [0.918, 0.882, 0.745, 0.312, 0.999, 0.994], "Qwen3-Next-80B": [0.933, 0.929, 0.697, 0.438, 1.047, 1.057], "DeepSeek-v3.2": [0.951, 0.936, 0.739, 0.375, 1.054, 1.059], "Gemma-3-4B": [0.676, 0.593, 0.141, 0.5, 1.032, 1.079], "Qwen3-14B": [0.88, 0.868, 0.709, 0.562, 1.081, 1.08], "Llama-3.2-3B": [0.809, 0.767, 0.545, 0.375, 1.079, 1.082], "GPT-OSS-120B": [0.83, 0.814, 0.545, 0.375, 1.075, 1.087], "GPT-OSS-20B": [0.858, 0.809, 0.642, 0.312, 1.091, 1.097] } },
    "Z:5w1h": { ratio: 0.243, sr: 0.833, j: { "DeepSeek-v3.2": [0.915, 0.859, 0.671, 0.558, 1.069, 1.079], "Llama-3.3-70B": [0.869, 0.782, 0.548, 0.512, 1.164, 1.162], "GPT-OSS-120B": [0.825, 0.787, 0.631, 0.465, 1.221, 1.304], "Gemma-3-27B": [0.795, 0.743, 0.476, 0.535, 1.053, 1.305], "Qwen3-Next-80B": [0.891, 0.855, 0.6, 0.674, 1.28, 1.305], "GPT-OSS-20B": [0.857, 0.798, 0.657, 0.279, 1.174, 1.312], "Qwen3-14B": [0.93, 0.862, 0.694, 0.488, 1.264, 1.352], "Gemma-3-4B": [0.513, 0.601, 0.216, 0.628, 1.79, 3.028], "Llama-3.2-3B": [-0.09, 0.352, -0.087, 0.442, 2.398, 18.134] } },
    "Z:coherence": { ratio: 0.167, sr: 0.819, j: { "GPT-OSS-120B": [0.875, 0.78, 0.646, 0.4, 1.28, 1.593], "Gemma-3-4B": [0.312, 0.12, -0.571, 0.46, 2.037, 2.375], "Llama-3.2-3B": [0.003, -0.378, -0.797, 0.46, 1.681, 2.781], "Qwen3-Next-80B": [0.516, 0.426, -0.053, 0.56, 1.909, 2.81], "Qwen3-14B": [0.535, 0.49, 0.042, 0.4, 1.596, 2.816], "Llama-3.3-70B": [0.373, 0.167, -0.306, 0.3, 1.291, 4.629], "GPT-OSS-20B": [0.684, 0.571, 0.271, 0.42, 1.955, 5.057], "DeepSeek-v3.2": [0.647, 0.566, 0.258, 0.3, 1.757, 7.871], "Gemma-3-27B": [0.619, 0.451, 0.185, 0.2, 1.399, 21.262] } },
    "Z:consistency": { ratio: 0.616, sr: 0.594, j: { "Gemma-3-4B": [-0.262, -0.396, -2.033, 0.656, 1.724, 1.84], "GPT-OSS-120B": [0.678, 0.602, 0.242, 0.344, 1.287, 2.516], "Llama-3.2-3B": [0.037, -0.086, -0.694, 0.177, 1.506, 2.751], "Qwen3-14B": [0.561, 0.566, 0.142, 0.219, 1.282, 3.365], "GPT-OSS-20B": [0.498, 0.517, 0.193, 0.281, 1.296, 3.693], "Qwen3-Next-80B": [-0.115, -0.153, -2.096, 0.521, 1.327, 3.832], "DeepSeek-v3.2": [0.028, -0.111, -1.315, 0.396, 1.329, 4.614], "Llama-3.3-70B": [0.358, 0.182, -1.128, 0.521, 1.095, 6.86], "Gemma-3-27B": [0.108, -0.107, -1.869, 0.281, 1.265, 9.616] } },
    "Z:fluency": { ratio: 1.118, sr: 0.486, j: { "GPT-OSS-120B": [0.226, 0.201, -0.475, 0.614, 1.066, 1.293], "Qwen3-14B": [0.139, 0.106, -0.623, 0.395, 1.197, 1.471], "DeepSeek-v3.2": [0.131, 0.043, -1.309, 0.579, 1.161, 1.493], "Llama-3.2-3B": [0.228, 0.179, -0.108, 0.482, 1.314, 1.518], "Qwen3-Next-80B": [0.284, 0.185, -0.697, 0.412, 1.118, 1.603], "GPT-OSS-20B": [0.065, 0.063, -0.749, 0.632, 1.326, 1.636], "Llama-3.3-70B": [-0.004, -0.085, -1.081, 0.474, 1.103, 2.069], "Gemma-3-27B": [-0.119, -0.172, -1.919, 0.553, 1.283, 2.144], "Gemma-3-4B": [-0.259, -0.233, -1.754, 0.711, 1.528, 2.997] } },
    "Z:relevance": { ratio: 0.329, sr: 0.757, j: { "Llama-3.3-70B": [0.604, 0.458, -0.344, 0.6, 1.546, 1.551], "Llama-3.2-3B": [-0.471, -0.556, -1.514, 0.508, 1.708, 1.691], "GPT-OSS-120B": [0.581, 0.412, -0.134, 0.523, 1.526, 1.795], "Qwen3-14B": [0.109, -0.05, -1.074, 0.431, 1.676, 1.801], "Gemma-3-4B": [0.269, 0.161, -1.055, 0.723, 1.463, 1.958], "GPT-OSS-20B": [0.672, 0.631, 0.198, 0.631, 1.583, 1.982], "DeepSeek-v3.2": [0.266, 0.203, -0.873, 0.692, 1.672, 2.192], "Gemma-3-27B": [0.051, -0.053, -1.916, 0.708, 1.74, 3.598], "Qwen3-Next-80B": [0.042, -0.033, -2.28, 0.677, 1.762, 3.814] } },
    "H:coherence": { ratio: 0.292, sr: 0.818, j: { "DeepSeek-v3.2": [0.727, 0.8, 0.576, 0.182, 0.591, 0.703], "Llama-3.3-70B": [0.582, 0.727, 0.247, 0.727, 0.683, 0.753], "GPT-OSS-120B": [0.497, 0.545, 0.116, 0.545, 0.781, 0.854], "Qwen3-14B": [0.738, 0.809, 0.705, 0.727, 0.846, 0.863], "Llama-3.2-3B": [0.455, 0.345, -0.825, 0.0, 1.109, 1.059], "Gemma-3-4B": [0.809, 0.764, 0.723, 0.636, 1.104, 1.1], "GPT-OSS-20B": [0.333, 0.691, 0.029, 0.727, 0.843, 1.116], "Gemma-3-27B": [0.318, 0.509, 0.234, 0.727, 1.018, 1.138], "Qwen3-Next-80B": [0.178, 0.336, -0.745, 0.636, 0.749, 1.464] } },
    "H:complexity": { ratio: 0.167, sr: 0.873, j: { "Llama-3.3-70B": [0.845, 0.809, 0.806, 0.429, 0.81, 0.816], "Gemma-3-4B": [0.719, 0.718, 0.531, 0.714, 0.915, 0.884], "Qwen3-14B": [0.808, 0.745, 0.756, 0.714, 0.878, 0.889], "GPT-OSS-120B": [0.863, 0.791, 0.744, 0.429, 0.901, 0.89], "DeepSeek-v3.2": [0.945, 0.873, 0.801, 0.571, 0.93, 0.912], "GPT-OSS-20B": [0.943, 0.936, 0.855, 0.429, 0.896, 0.957], "Gemma-3-27B": [0.804, 0.827, 0.678, 0.286, 1.091, 1.106], "Llama-3.2-3B": [0.849, 0.791, 0.646, 0.429, 1.116, 1.125], "Qwen3-Next-80B": [0.717, 0.582, 0.127, 0.571, 1.1, 1.434] } },
    "H:empathy": { ratio: 0.339, sr: 0.855, j: { "DeepSeek-v3.2": [0.755, 0.782, 0.442, 0.5, 0.828, 0.852], "Llama-3.3-70B": [0.791, 0.773, 0.488, 0.75, 0.909, 0.891], "Llama-3.2-3B": [0.936, 0.773, 0.393, 0.75, 0.966, 0.907], "Qwen3-14B": [0.809, 0.809, 0.587, 0.75, 0.934, 0.931], "GPT-OSS-120B": [0.802, 0.736, 0.57, 0.75, 0.934, 0.935], "GPT-OSS-20B": [0.9, 0.809, 0.815, 0.25, 0.978, 0.978], "Gemma-3-4B": [0.405, 0.273, 0.382, 0.125, 1.033, 0.999], "Gemma-3-27B": [0.555, 0.536, 0.142, 0.625, 1.026, 1.003], "Qwen3-Next-80B": [0.418, 0.345, -0.755, 0.75, 1.076, 1.036] } },
    "H:engagement": { ratio: 0.243, sr: 0.873, j: { "GPT-OSS-120B": [0.791, 0.745, 0.531, 0.571, 0.821, 0.792], "Gemma-3-4B": [0.909, 0.882, 0.838, 0.286, 0.923, 0.897], "GPT-OSS-20B": [0.855, 0.836, 0.75, 0.714, 0.903, 0.904], "Qwen3-14B": [0.764, 0.764, 0.478, 0.857, 0.887, 0.904], "DeepSeek-v3.2": [0.7, 0.7, 0.377, 0.571, 0.821, 0.948], "Llama-3.3-70B": [0.709, 0.764, 0.489, 0.857, 0.932, 0.972], "Gemma-3-27B": [0.764, 0.764, 0.408, 0.571, 1.077, 1.117], "Llama-3.2-3B": [0.945, 0.891, 0.757, 0.286, 1.09, 1.142], "Qwen3-Next-80B": [0.405, 0.245, -0.388, 0.714, 1.196, 1.304] } },
    "H:relevance": { ratio: 0.332, sr: 0.764, j: { "DeepSeek-v3.2": [0.464, 0.6, 0.719, 0.429, 0.75, 0.764], "GPT-OSS-120B": [0.582, 0.6, 0.747, 0.357, 0.811, 0.765], "Llama-3.3-70B": [0.4, 0.618, 0.668, 0.5, 0.806, 0.858], "GPT-OSS-20B": [0.653, 0.691, 0.821, 0.214, 0.881, 0.86], "Qwen3-14B": [0.729, 0.782, 0.862, 0.5, 0.924, 0.932], "Llama-3.2-3B": [0.627, 0.545, 0.617, 0.714, 1.063, 1.019], "Qwen3-Next-80B": [0.027, -0.073, -0.367, 0.786, 0.876, 1.021], "Gemma-3-4B": [0.533, 0.436, 0.63, 0.786, 1.076, 1.082], "Gemma-3-27B": [0.278, 0.245, 0.349, 0.714, 1.036, 1.091] } },
    "H:surprise": { ratio: 0.319, sr: 0.727, j: { "Llama-3.2-3B": [0.882, 0.655, 0.308, 0.4, 0.972, 0.898], "Llama-3.3-70B": [0.727, 0.709, 0.361, 0.6, 0.953, 0.95], "GPT-OSS-120B": [0.615, 0.636, 0.245, 0.467, 0.944, 0.969], "Qwen3-Next-80B": [0.482, 0.445, -0.54, 0.533, 1.103, 1.062], "Qwen3-14B": [0.727, 0.7, 0.338, 0.467, 1.047, 1.068], "Gemma-3-27B": [0.436, 0.291, -0.817, 0.667, 1.124, 1.078], "Gemma-3-4B": [0.621, 0.518, 0.528, 0.133, 1.098, 1.088], "GPT-OSS-20B": [0.834, 0.773, 0.523, 0.267, 1.018, 1.103], "DeepSeek-v3.2": [0.373, 0.364, -0.453, 0.8, 1.008, 1.13] } }
  };

  var st = { view: "syn", synShow: "rho", set: "S", dim: "coherence", show: "rank", goal: "risk", gamma: 0.3 };
  var NS = "http://www.w3.org/2000/svg", W, ROW, NARROW; // set in render() from the available width
  var HI = "var(--series-1)", BASE = "var(--text-muted)", BAD = "var(--series-2)";

  function f(v, n) { n = n == null ? 2 : n; var p = Math.pow(10, n); return (v < 0 ? "−" : "") + (Math.round(Math.abs(v) * p + 1e-9) / p).toFixed(n); }
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function text(p, x, y, s, o) {
    o = o || {};
    var t = el("text", { x: x, y: y, "text-anchor": o.a || "start", style: "fill:var(--text-" + (o.c || "primary") + ");font-size:" + (o.s || 12) + "px;font-weight:" + (o.w || 400) + (o.halo ? ";paint-order:stroke;stroke:var(--surface-1);stroke-width:3px" : "") }, p);
    t.textContent = s;
  }
  function showTip(e, html) {
    var r = e.target.getBoundingClientRect();
    tip.innerHTML = html;
    tip.style.left = Math.max(4, Math.min((e.clientX || r.left + 40) + 12, window.innerWidth - tip.offsetWidth - 8)) + "px";
    tip.style.top = (e.clientY || r.bottom) + 12 + "px";
    tip.style.opacity = "1";
  }
  function hideTip() { tip.style.opacity = "0"; }
  function hit(svg, y, html) {
    var h = el("rect", { x: 1, y: y - ROW / 2 - (NARROW ? 12 : 0), width: W - 2, height: ROW, fill: "transparent", tabindex: "0", role: "img", "aria-label": html.replace(/<[^>]+>/g, " ") }, svg);
    h.addEventListener("mousemove", function (e) { showTip(e, html); });
    h.addEventListener("mouseleave", hideTip);
    h.addEventListener("focus", function (e) { showTip(e, html); h.style.stroke = HI; });
    h.addEventListener("blur", function () { hideTip(); h.style.stroke = ""; });
  }
  function seg(label, opts, cur, pick) {
    var w = document.createElement("div");
    w.innerHTML = '<span class="rj-ctrl-label">' + label + "</span>";
    var g = document.createElement("div");
    g.className = "rj-tabs";
    g.setAttribute("role", "group");
    g.setAttribute("aria-label", label);
    opts.forEach(function (o, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "rj-tab"; b.textContent = o[1];
      b.setAttribute("aria-pressed", String(o[0] === cur));
      b.addEventListener("click", function () {
        pick(o[0]); hideTip(); render();
        var again = root.querySelector('[aria-label="' + label + '"]'); // keep keyboard focus after redraw
        if (again && again.children[i]) again.children[i].focus();
      });
      g.appendChild(b);
    });
    w.appendChild(g);
    return w;
  }

  // One dot-plot column: draws title and axis, returns a function that draws one value.
  function panel(svg, x0, x1, lo, hi, title, y0, y1, line) {
    var x = function (v) { return x0 + (v - lo) / (hi - lo) * (x1 - x0); };
    // Narrow screens: long titles take two lines.
    if (NARROW && title.length > 6) { text(svg, x0, y0 - 22, title.slice(0, 5), { w: 600 }); text(svg, x0, y0 - 8, title.slice(5), { w: 600 }); }
    else text(svg, x0, y0 - 14, title, { w: 600 });
    (lo < 0 ? [lo, 0, hi] : [lo, (lo + hi) / 2, hi]).forEach(function (v) {
      el("line", { x1: x(v), x2: x(v), y1: y0, y2: y1, style: "stroke:var(--" + (v === 0 && lo < 0 ? "text-muted" : "gridline") + ");stroke-width:1" }, svg);
      text(svg, x(v), y1 + 14, f(v, v % 1 ? 1 : 0), { a: "middle", s: 11, c: "muted" });
    });
    if (line != null) {
      el("line", { x1: x(line), x2: x(line), y1: y0, y2: y1, style: "stroke:" + BAD + ";stroke-width:1.5;stroke-dasharray:4 3" }, svg);
    }
    return function (v, y, color, off) {
      el("line", { x1: x(Math.max(lo, 0)), x2: x(v), y1: y, y2: y, style: "stroke:" + color + ";stroke-width:2;opacity:" + (off ? 0.3 : 0.7) }, svg);
      el("circle", { cx: x(v), cy: y, r: 5, style: "fill:" + (off ? "var(--surface-1)" : color) + ";stroke:" + color + ";stroke-width:1.5" }, svg);
      // Label on the outer side of the dot; above the stem when there is no room outside.
      var neg = v < 0, room = neg ? x(v) - x0 > 30 : x1 - x(v) > 22;
      text(svg, room ? x(v) + (neg ? -9 : 9) : x(v) + (neg ? 9 : -9), room ? y + 4 : y - 4, f(v), { a: neg === room ? "end" : "start", s: 11, c: off ? "muted" : "primary", halo: 1 });
    };
  }

  // Row name: left of the row, or on its own line above the marks on narrow screens.
  function rowName(svg, L, y, s, o) {
    o.a = NARROW ? "start" : "end";
    text(svg, NARROW ? 2 : L - 12, NARROW ? y - 20 : y + 4, s, o);
  }

  // The paper's protocol: ruler gate, judge gate, then the declared goal.
  function decide(d) {
    var ok = Object.keys(d.j).filter(function (n) { var v = d.j[n]; return v[4] >= 0.5 && v[4] <= 1.5 && v[5] >= 0.5 && v[5] <= 1.5; });
    if (d.ratio > 1) return { out: "拒否", why: "物差しが粗く、判定役を比べる根拠がない", ok: ok };
    if (!ok.length) return { out: "拒否", why: "点の付け方の点検に合格した判定役がいない", ok: ok };
    var fit = st.goal === "risk" ? ok.filter(function (n) { return d.j[n][3] <= st.gamma; }) : ok;
    if (!fit.length) return { out: "棄権", why: "根拠のない差を付けた割合が " + f(st.gamma) + " 以下の判定役がいない", ok: ok };
    var k = st.goal === "rank" ? 1 : 2;
    var best = fit.reduce(function (a, b) { return d.j[b][k] > d.j[a][k] ? b : a; });
    var warn = d.ratio > 0.25;
    return { out: warn ? "選択（警告つき）" : "選択", why: best + (warn ? "。物差しが粗いため、細かい差は主張できない" : ""), ok: ok, best: best };
  }
  function band(r) { return r <= 0.25 ? "細かい" : r <= 0.5 ? "粗いが使用できる" : r <= 1 ? "鈍い" : "使用できない"; }

  function drawSyn(svg, table) {
    var only = st.synShow === "rho", y0 = 40, y1 = y0 + SYN.length * ROW, L = NARROW ? 8 : 232;
    svg.setAttribute("viewBox", "0 0 " + W + " " + (y1 + 24));
    var p1 = panel(svg, L, only ? W - 20 : NARROW ? 92 : 340, 0, 1, "相関係数", y0, y1);
    var p2 = only ? null : panel(svg, NARROW ? 112 : 366, NARROW ? 200 : 496, -1, 1, "差の大きさの一致", y0, y1);
    var p3 = only ? null : panel(svg, NARROW ? 220 : 522, W - 12, 0, 1, "根拠のない差", y0, y1);
    SYN.forEach(function (r, i) {
      var y = y0 + i * ROW + ROW / 2 + (NARROW ? 12 : 0), hi = !only && (r[0] === "近い組を離す" || r[0] === "差を縮める"), c = hi ? HI : BASE;
      rowName(svg, L, y, r[0], { w: hi ? 700 : 400 });
      p1(r[1], y, c);
      if (!only) { p2(r[2], y, c); p3(r[3], y, c); }
      hit(svg, y, "<b>" + r[0] + "</b><br>相関係数：" + f(r[1], 3) + (only ? "" : "<br>差の大きさの一致（nSMF）：" + f(r[2], 3) + "<br>根拠のない差を付けた割合（FSR）：" + f(r[3], 3)));
    });
    table.innerHTML = "<caption>人工の判定役 9 種の測定値、出典：論文の Table 1</caption><thead><tr><th>判定役の作り方</th><th>相関係数</th><th>差の大きさの一致</th><th>根拠のない差を付けた割合</th></tr></thead><tbody>" +
      SYN.map(function (r) { return "<tr><td>" + r[0] + "</td>" + [1, 2, 3].map(function (k) { return "<td class=num>" + f(r[k], 3) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody>";
    return only ? "9 種のうち 8 種の相関係数が 0.875 以上であり、欠点の違いが見えない"
      : "「差を縮める」と「近い組を離す」は、相関係数が高くても差の大きさが人と合わない";
  }

  function drawReal(svg, table) {
    var d = DATA[st.set + ":" + st.dim], names = Object.keys(d.j).sort(function (a, b) { return d.j[b][0] - d.j[a][0]; });
    var r = decide(d), rank = st.show === "rank", L = NARROW ? 8 : 118, y0 = rank ? 40 : NARROW ? 142 : 122, y1 = y0 + names.length * ROW;
    var col = function (k) { return names.map(function (n) { return d.j[n][k]; }); };
    svg.setAttribute("viewBox", "0 0 " + W + " " + (y1 + 24));
    var rlo = Math.min.apply(null, col(rank ? 0 : 1)) < 0 ? -1 : 0, lo = Math.min(0, Math.floor(Math.min.apply(null, col(2))));
    var p1, p2, p3;
    if (rank) p1 = panel(svg, L, W - 60, rlo, 1, "相関係数", y0, y1);
    else {
      // Ruler strip, drawn to scale: the smallest separable gap against the spread of the systems.
      var U = NARROW ? 240 : 380, out = NARROW || d.ratio > 0.6, ya = NARROW ? 18 : 8, yb = NARROW ? 58 : 36;
      var cap = function (y, t) { text(svg, NARROW ? L : L - 12, y + (NARROW ? -5 : 13), t, { a: NARROW ? "start" : "end", s: 11, c: "secondary" }); };
      cap(ya, "点数の広がり");
      el("rect", { x: L, y: ya, width: U, height: 18, rx: 3, style: "fill:none;stroke:var(--text-muted)" }, svg);
      for (var t = d.ratio; t < 0.98; t += d.ratio) el("line", { x1: L + U * t, x2: L + U * t, y1: ya, y2: ya + 18, style: "stroke:var(--text-muted)" }, svg);
      cap(yb, "区別に必要な差");
      el("rect", { x: L, y: yb, width: U * d.ratio, height: 18, rx: 3, style: "fill:" + (d.ratio > 1 ? BAD : BASE) }, svg);
      var note = "広がりの " + Math.round(d.ratio * 100) + "%（" + band(d.ratio) + "）";
      if (!NARROW) note += "、順序を確かめられた組は " + (d.sr * 100).toFixed(1) + "%";
      text(svg, out ? L : L + U * d.ratio + 8, yb + (out ? 34 : 13), note, { w: 600 });
      if (!NARROW) text(svg, L, y0 - 14, "点の付け方", { w: 600 });
      p1 = panel(svg, NARROW ? 8 : 212, NARROW ? 92 : 324, rlo, 1, "順位の一致", y0, y1);
      p2 = panel(svg, NARROW ? 112 : 354, NARROW ? 200 : 484, lo, 1, "差の大きさの一致", y0, y1);
      p3 = panel(svg, NARROW ? 220 : 514, W - 12, 0, 1, "根拠のない差", y0, y1, st.goal === "risk" ? st.gamma : null);
    }
    names.forEach(function (n, i) {
      var y = y0 + i * ROW + ROW / 2 + (NARROW ? 12 : 0), v = d.j[n], pass = r.ok.indexOf(n) >= 0, off = !rank && (!pass || d.ratio > 1);
      var hi = rank ? i === 0 : n === r.best, c = hi ? HI : BASE;
      rowName(svg, L, y, n, { w: hi ? 700 : 400, c: off ? "muted" : "primary" });
      if (rank) { p1(v[0], y, c); if (hi) text(svg, W - 46, y + 4, "1 位", { w: 700 }); }
      else {
        text(svg, NARROW ? 150 : L, NARROW ? y - 20 : y + 4, pass ? "✓ 合格" : "× 不合格", { c: pass ? "primary" : "muted" });
        p1(v[1], y, c, off); p2(v[2], y, c, off); p3(v[3], y, c, off);
      }
      hit(svg, y, "<b>" + n + "</b><br>人の平均との相関係数：" + f(v[0], 3) + (rank ? "" : "<br>点の付け方：" + (pass ? "合格" : "不合格") + "（infit " + f(v[4]) + "、outfit " + f(v[5]) + "）<br>順位の一致：" + f(v[1], 3) + "<br>差の大きさの一致（nSMF）：" + f(v[2], 3) + "<br>根拠のない差を付けた割合（FSR）：" + f(v[3], 3)));
    });
    table.innerHTML = "<caption>" + SETS[st.set] + "・" + DIMS[st.dim] + "、出典：論文の Table 13〜18</caption><thead><tr><th>判定役</th><th>相関係数</th><th>infit</th><th>outfit</th><th>順位の一致</th><th>差の大きさの一致</th><th>根拠のない差を付けた割合</th></tr></thead><tbody>" +
      names.map(function (n) { var v = d.j[n]; return "<tr><td>" + n + "</td>" + [0, 4, 5, 1, 2, 3].map(function (k) { return "<td class=num>" + f(v[k], 3) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody>";
    return rank ? "相関係数の 1 位は " + names[0] + "。物差しと判定役の点検の結果は、この順位表に出ない" : r.out + "：" + r.why;
  }

  function render() {
    root.innerHTML = "";
    NARROW = root.clientWidth < 460;
    W = NARROW ? 310 : 640;
    ROW = NARROW ? 50 : 30;
    var c = document.createElement("div");
    c.className = "rj-controls";
    c.appendChild(seg("調べる判定役", [["syn", "欠点を作り込んだ人工の判定役"], ["real", "実際の AI"]], st.view, function (v) { st.view = v; }));
    if (st.view === "syn") {
      c.appendChild(seg("見せ方", [["rho", "相関係数のみ"], ["all", "3 つの量を並べる"]], st.synShow, function (v) { st.synShow = v; }));
    } else {
      c.appendChild(seg("データ", Object.keys(SETS).map(function (k) { return [k, SETS[k]]; }), st.set, function (v) { st.set = v; if (!DATA[v + ":" + st.dim]) st.dim = "coherence"; }));
      c.appendChild(seg("評価の観点", Object.keys(DATA).filter(function (k) { return k[0] === st.set; }).map(function (k) { return [k.slice(2), DIMS[k.slice(2)]]; }), st.dim, function (v) { st.dim = v; }));
      c.appendChild(seg("見せ方", [["rank", "相関係数の順位表"], ["audit", "3 段階の点検"]], st.show, function (v) { st.show = v; }));
      if (st.show === "audit") {
        c.appendChild(seg("目的", [["rank", "順位をそろえる"], ["nsmf", "差の大きさも保つ"], ["risk", "根拠のない差を避ける"]], st.goal, function (v) { st.goal = v; }));
        if (st.goal === "risk") c.appendChild(seg("根拠のない差を付けた割合の上限", [[0.2, "0.20"], [0.3, "0.30"], [0.4, "0.40"]], st.gamma, function (v) { st.gamma = v; }));
      }
    }
    root.appendChild(c);
    var head = document.createElement("div");
    head.className = "rj-head";
    head.setAttribute("role", "status");
    root.appendChild(head);
    var svg = el("svg", { class: "rj-svg", role: "group", "aria-label": "判定役ごとの測定値のグラフ" }, root);
    var leg = document.createElement("div");
    leg.className = "rj-legend";
    root.appendChild(leg);
    var det = document.createElement("details");
    det.innerHTML = '<summary>表で見る</summary><div style="overflow-x:auto"><table></table></div>';
    root.appendChild(det);
    head.textContent = (st.view === "syn" ? drawSyn : drawReal)(svg, det.querySelector("table"));
    var k = function (color, s, hollow) { return '<span><span class="rj-sw" style="border-color:' + color + ";background:" + (hollow ? "none" : color) + '"></span>' + s + "</span>"; };
    if (st.view === "syn") leg.innerHTML = st.synShow === "all" ? k(HI, "相関係数は高いが、差の大きさの一致が 0.5 未満の判定役") + k(BASE, "そのほか") : "";
    else if (st.show === "rank") leg.innerHTML = k(HI, "相関係数が 1 位の判定役") + k(BASE, "そのほか");
    else leg.innerHTML = k(HI, "選ばれた判定役") + k(BASE, "そのほかの判定役") + k(BASE, "点検で除いた判定役", true) + (st.goal === "risk" ? '<span><span class="rj-dash"></span>上限</span>' : "");
  }
  render();
  window.addEventListener("resize", function () { if ((root.clientWidth < 460) !== NARROW) render(); });
})();
