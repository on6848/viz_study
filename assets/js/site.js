// Shared site behaviour: theme toggle + (on the top page) paper card list.
(function () {
  "use strict";

  var STORAGE_KEY = "viz_study_theme";
  var MODE_KEY = "viz_study_mode";
  // サイトの根（papers.json の場所）。site.js の src から求める（記事ページは ../../）。
  var ROOT = (function () {
    var s = document.currentScript && document.currentScript.getAttribute("src") || "";
    return s.split("assets/js/site.js")[0];
  })();

  // 読み手のモード：beginner（はじめての人向け、既定）／expert（可視化研究者向け）。
  // ページ内の [data-for="beginner"] / [data-for="expert"] の出し分けは CSS で行う。
  function currentMode() {
    try { return localStorage.getItem(MODE_KEY) === "expert" ? "expert" : "beginner"; } catch (e) { return "beginner"; }
  }
  function setMode(m) {
    try { localStorage.setItem(MODE_KEY, m); } catch (e) {}
    document.documentElement.setAttribute("data-mode", m);
    document.querySelectorAll("[data-mode-btn]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-mode-btn") === m));
    });
    buildToc();
    document.dispatchEvent(new Event("viz-mode"));
  }
  document.documentElement.setAttribute("data-mode", currentMode());

  function addModeToggle() {
    var nav = document.querySelector(".site-header nav");
    if (!nav || nav.querySelector(".mode-toggle")) return;
    var box = document.createElement("div");
    box.className = "mode-toggle";
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "読み手のモード");
    box.innerHTML =
      '<button type="button" data-mode-btn="beginner">はじめての人</button>' +
      '<button type="button" data-mode-btn="expert">研究者</button>';
    box.addEventListener("click", function (e) {
      var m = e.target.getAttribute && e.target.getAttribute("data-mode-btn");
      if (m) setMode(m);
    });
    nav.insertBefore(box, nav.firstChild);
    setMode(currentMode());
  }

  function applyTheme(theme) {
    if (theme === "dark" || theme === "light") {
      document.documentElement.setAttribute("data-theme", theme);
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }

  function currentTheme() {
    try {
      return localStorage.getItem(STORAGE_KEY) || "system";
    } catch (e) {
      return "system";
    }
  }

  function cycleTheme() {
    var order = ["system", "light", "dark"];
    var next = order[(order.indexOf(currentTheme()) + 1) % order.length];
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch (e) {
      /* private browsing etc: theme just won't persist */
    }
    applyTheme(next === "system" ? null : next);
    updateToggleLabel();
  }

  function updateToggleLabel() {
    var btn = document.querySelector("[data-theme-toggle]");
    if (!btn) return;
    var t = currentTheme();
    var label = { system: "Theme: 自動", light: "Theme: ライト", dark: "Theme: ダーク" }[t];
    btn.textContent = label;
  }

  document.addEventListener("DOMContentLoaded", function () {
    applyTheme(currentTheme() === "system" ? null : currentTheme());
    var btn = document.querySelector("[data-theme-toggle]");
    if (btn) {
      btn.addEventListener("click", cycleTheme);
      updateToggleLabel();
    }

    addSidebar();
    addModeToggle();
    var grid = document.querySelector("[data-paper-grid]");
    if (grid) renderPaperGrid(grid);
  });

  // ブログ風の 2 カラム：本文を article に入れ、右にサイドバーを足す。
  function addSidebar() {
    var main = document.querySelector("main.wrap");
    if (!main || main.classList.contains("has-sidebar") || main.hasAttribute("data-no-sidebar")) return;
    var post = document.createElement("article");
    post.className = "post";
    while (main.firstChild) post.appendChild(main.firstChild);
    var side = document.createElement("aside");
    side.className = "sidebar";
    side.innerHTML =
      '<section class="widget"><h4>このサイトについて</h4>' +
        '<p>可視化の研究論文を、触れるデモと図説で紹介するブログです。右上で「はじめての人」と「研究者」の読み方を切り替えられます。</p></section>' +
      '<section class="widget toc-widget" hidden><h4>目次</h4><ol data-toc></ol></section>' +
      '<section class="widget"><h4>最近の記事</h4><ul class="recent" data-recent><li>読み込み中…</li></ul></section>';
    main.appendChild(post);
    main.appendChild(side);
    main.classList.add("has-sidebar");
    decoratePost(post);
    buildToc();
    fetch(ROOT + "papers.json?v=" + Date.now())
      .then(function (r) { return r.json(); })
      .then(function (papers) {
        papers.sort(function (a, b) { return b.date.localeCompare(a.date); });
        addPostNav(post, papers);
        side.querySelector("[data-recent]").innerHTML = papers.slice(0, 6).map(function (p) {
          return '<li><a href="' + ROOT + "papers/" + encodeURIComponent(p.slug) + '/">' +
            (p.locked ? "🔒 " : "") + escapeHtml(p.title.split(":")[0]) + "</a>" +
            '<span class="recent-date">' + escapeHtml(p.date) + "</span></li>";
        }).join("");
      })
      .catch(function () { side.querySelector("[data-recent]").innerHTML = ""; });
  }

  // 記事ページの飾り：日付・読了時間・アイキャッチ（preview.svg）。
  function thisSlug() {
    var m = location.pathname.match(/papers\/([^/]+)\/?/);
    return m ? decodeURIComponent(m[1]) : null;
  }
  function decoratePost(post) {
    var slug = thisSlug(), h1 = post.querySelector("h1");
    if (!slug || !h1) return;
    var info = document.createElement("div");
    info.className = "post-info";
    var minutes = function () {  // 今のモードで見えている本文の文字数から（500 字／分）
      return Math.max(1, Math.round(post.innerText.length / 500));
    };
    info.innerHTML = "<span>" + escapeHtml(slug.slice(0, 10)) + "</span><span data-read></span>";
    h1.parentNode.insertBefore(info, h1.nextSibling);
    var upd = function () { info.querySelector("[data-read]").textContent = "読了 約 " + minutes() + " 分"; };
    upd();
    document.addEventListener("viz-mode", upd);
    fetch("preview.svg").then(function (r) { return r.ok ? r.text() : ""; }).then(function (svg) {
      if (!svg) return;
      var eye = document.createElement("div");
      eye.className = "eyecatch";
      eye.innerHTML = svg;
      var at = post.querySelector(".meta") || info;
      if (at.nextElementSibling && at.nextElementSibling.querySelector(".tag")) at = at.nextElementSibling;  // タグの下に置く
      at.parentNode.insertBefore(eye, at.nextSibling);
    }).catch(function () {});
  }
  function addPostNav(post, papers) {
    var slug = thisSlug();
    var i = papers.findIndex(function (p) { return p.slug === slug; });
    if (i < 0) return;
    var link = function (p, cls, label) {
      return p ? '<a class="' + cls + '" href="' + ROOT + "papers/" + encodeURIComponent(p.slug) + '/"><small>' + label + "</small>" +
        (p.locked ? "🔒 " : "") + escapeHtml(p.title.split(":")[0]) + "</a>" : "";
    };
    var nav = document.createElement("nav");
    nav.className = "post-nav";
    nav.innerHTML = link(papers[i + 1], "prev", "← 前の記事") + link(papers[i - 1], "next", "次の記事 →");
    post.appendChild(nav);
  }

  // 目次：今のモードで見えている h2 だけを並べる（モードを切り替えたら作り直す）。
  function buildToc() {
    var ol = document.querySelector("[data-toc]");
    var post = document.querySelector("article.post");
    if (!ol || !post || document.querySelector("[data-paper-grid]")) return;
    var hs = Array.prototype.filter.call(post.querySelectorAll("h2"), function (h) { return h.offsetParent !== null; });
    hs.forEach(function (h, i) { if (!h.id) h.id = "sec-" + i; });
    ol.innerHTML = hs.map(function (h) { return '<li><a href="#' + h.id + '">' + escapeHtml(h.textContent) + "</a></li>"; }).join("");
    ol.parentNode.hidden = hs.length === 0;
  }

  function renderPaperGrid(grid) {
    // cache-bust papers.json so a new entry shows up immediately after a
    // GitHub Pages deploy, instead of waiting out a stale cached copy.
    fetch("papers.json?v=" + Date.now())
      .then(function (r) { return r.json(); })
      .then(function (papers) {
        papers.sort(function (a, b) { return b.date.localeCompare(a.date); });
        if (papers.length === 0) {
          grid.innerHTML = '<p style="color:var(--text-muted)">まだ論文がありません。最初の一本を投げてください。</p>';
          return;
        }
        // Each card shows papers/<slug>/preview.svg — a small static snapshot
        // of the actual technique used in that paper's demo (like a D3
        // example-gallery thumbnail), not a decorative abstraction.
        return Promise.all(papers.map(function (p) {
          return fetch("papers/" + encodeURIComponent(p.slug) + "/preview.svg?v=" + Date.now())
            .then(function (r) { return r.ok ? r.text() : fallbackPreview(); })
            .catch(function () { return fallbackPreview(); })
            .then(function (svg) { return { paper: p, svg: svg }; });
        })).then(function (items) {
          grid.innerHTML = items.map(function (item) {
            var p = item.paper;
            var tagChips = (p.tags || []).slice(0, 3).map(function (t) {
              return '<span class="tag-chip"><span class="dot" style="background:var(' + colorForTag(t) + ')"></span>' + escapeHtml(t) + "</span>";
            }).join("");
            return (
              '<a class="card" href="papers/' + encodeURIComponent(p.slug) + '/">' +
                '<div class="card-banner">' + item.svg + "</div>" +
                '<div class="card-body">' +
                  '<div class="card-date">' + escapeHtml(p.date) + "</div>" +
                  "<h3>" + (p.locked ? '<span title="有料の論文（パスワードで開く）">🔒 </span>' : "") + escapeHtml(p.title) + "</h3>" +
                  (p.oneLiner ? '<p class="card-excerpt">' + escapeHtml(p.oneLiner) + "</p>" : "") +
                  '<div class="card-tags">' + tagChips + "</div>" +
                "</div>" +
              "</a>"
            );
          }).join("");
        });
      })
      .catch(function (err) {
        grid.innerHTML = '<p style="color:var(--text-muted)">papers.json の読み込みに失敗しました: ' + escapeHtml(String(err)) + "</p>";
      });
  }

  // Used only if a paper folder is missing preview.svg (shouldn't happen —
  // CLAUDE.md requires authoring one per paper).
  function fallbackPreview() {
    return '<svg viewBox="0 0 260 84" role="presentation" aria-hidden="true">' +
      '<rect x="8" y="8" width="244" height="68" rx="6" fill="none" stroke="var(--border)"></rect>' +
      "</svg>";
  }

  var TAG_COLORS = ["--series-1", "--series-2", "--series-3", "--series-4", "--series-5", "--series-6", "--series-7", "--series-8"];

  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function colorForTag(tag) {
    return TAG_COLORS[hashStr(String(tag)) % TAG_COLORS.length];
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
})();
