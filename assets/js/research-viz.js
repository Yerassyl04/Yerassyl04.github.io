/* Research page visualizations: OpenAlex metrics, topic map, co-authorship network.
   Renders from the build-time snapshot first, then refreshes from the OpenAlex API. */
(function () {
  "use strict";

  var DATA = window.RESEARCH_DATA;
  if (!DATA || typeof d3 === "undefined") return;

  var API = "https://api.openalex.org";
  var MIN_TOPIC_SCORE = 0.1; // ignore weak topic assignments
  var tooltip = document.getElementById("viz-tooltip");

  function normDoi(d) {
    return (d || "").toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, "");
  }

  // Site titles are cleaner than OpenAlex's (some are ALL CAPS) – prefer them.
  var siteTitleByDoi = {};
  DATA.publications.forEach(function (p) {
    siteTitleByDoi[normDoi(p.doi)] = p.title;
  });

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- tooltip ---------- */
  function showTip(html, evt) {
    tooltip.innerHTML = html;
    tooltip.hidden = false;
    moveTip(evt);
  }
  function moveTip(evt) {
    if (tooltip.hidden) return;
    var pad = 14;
    var w = tooltip.offsetWidth;
    var h = tooltip.offsetHeight;
    var x = evt.clientX + pad;
    var y = evt.clientY + pad;
    if (x + w > window.innerWidth - 8) x = evt.clientX - w - pad;
    if (y + h > window.innerHeight - 8) y = evt.clientY - h - pad;
    tooltip.style.left = Math.max(8, x) + "px";
    tooltip.style.top = Math.max(8, y) + "px";
  }
  function hideTip() {
    tooltip.hidden = true;
  }
  document.addEventListener("scroll", hideTip, { passive: true });

  /* ---------- metrics ---------- */
  function renderMetrics(m, asOf) {
    Object.keys(m).forEach(function (k) {
      var el = document.querySelector('[data-metric="' + k + '"]');
      if (el && m[k] !== undefined && m[k] !== null) el.textContent = m[k];
    });
    var asof = document.getElementById("rm-asof");
    if (asof && asOf) asof.textContent = asOf;
  }

  /* ---------- generic force graph ---------- */
  function forceGraph(svgEl, nodes, links, opts) {
    var svg = d3.select(svgEl);
    svg.selectAll("*").remove();
    var width = svgEl.clientWidth || 700;
    var height = opts.height;
    svg.attr("viewBox", [0, 0, width, height]).attr("height", height);

    var neighbors = {};
    links.forEach(function (l) {
      var s = l.source.id || l.source;
      var t = l.target.id || l.target;
      (neighbors[s] = neighbors[s] || {})[t] = true;
      (neighbors[t] = neighbors[t] || {})[s] = true;
    });

    var sim = d3
      .forceSimulation(nodes)
      .force("link", d3.forceLink(links).id(function (d) { return d.id; }).distance(opts.linkDistance).strength(opts.linkStrength || 0.6))
      .force("charge", d3.forceManyBody().strength(opts.charge))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("x", d3.forceX(width / 2).strength(0.06))
      .force("y", d3.forceY(height / 2).strength(0.09))
      .force("collide", d3.forceCollide().radius(function (d) { return d.collide || d.r + (d.labelPad || 4); }).iterations(2));

    var link = svg
      .append("g")
      .attr("class", "viz-links")
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke-width", function (d) { return d.width || 1; });

    var node = svg
      .append("g")
      .selectAll("g")
      .data(nodes)
      .join("g")
      .attr("class", function (d) { return "viz-node " + (d.cls || ""); })
      .attr("tabindex", 0)
      .attr("role", "button")
      .attr("aria-label", function (d) { return d.aria || d.label || d.id; });

    // invisible larger hit target
    node.append("circle").attr("class", "viz-hit").attr("r", function (d) { return Math.max(d.r + 6, 12); });
    node.append("circle").attr("class", "viz-dot").attr("r", function (d) { return d.r; });
    node
      .filter(function (d) { return d.showLabel; })
      .append("text")
      .attr("class", "viz-label")
      .attr("dy", function (d) { return d.r + 13; })
      .attr("text-anchor", "middle")
      .text(function (d) { return d.label; });

    function highlight(d) {
      var keep = neighbors[d.id] || {};
      node.classed("is-dim", function (n) { return n.id !== d.id && !keep[n.id]; });
      link.classed("is-dim", function (l) { return l.source.id !== d.id && l.target.id !== d.id; });
      link.classed("is-hot", function (l) { return l.source.id === d.id || l.target.id === d.id; });
    }
    function clear() {
      node.classed("is-dim", false);
      link.classed("is-dim", false).classed("is-hot", false);
    }

    node
      .on("pointerenter", function (evt, d) { highlight(d); showTip(opts.tip(d), evt); })
      .on("pointermove", moveTip)
      .on("pointerleave", function () { clear(); hideTip(); })
      .on("focus", function (evt, d) {
        highlight(d);
        var b = this.getBoundingClientRect();
        showTip(opts.tip(d), { clientX: b.right, clientY: b.top });
      })
      .on("blur", function () { clear(); hideTip(); })
      .call(
        d3
          .drag()
          .on("start", function (evt, d) {
            if (!evt.active) sim.alphaTarget(0.2).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on("drag", function (evt, d) {
            d.fx = evt.x;
            d.fy = evt.y;
          })
          .on("end", function (evt, d) {
            if (!evt.active) sim.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      );

    sim.on("tick", function () {
      nodes.forEach(function (d) {
        var m = d.r + 4;
        var mx = d.showLabel && d.label ? Math.max(m, d.label.length * 3.1 + 4) : m;
        d.x = Math.max(mx, Math.min(width - mx, d.x));
        d.y = Math.max(m, Math.min(height - m - (d.showLabel ? 16 : 0), d.y));
      });
      link
        .attr("x1", function (d) { return d.source.x; })
        .attr("y1", function (d) { return d.source.y; })
        .attr("x2", function (d) { return d.target.x; })
        .attr("y2", function (d) { return d.target.y; });
      node.attr("transform", function (d) { return "translate(" + d.x + "," + d.y + ")"; });
    });
  }

  /* ---------- topic map ---------- */
  function renderTopicMap(works) {
    var svgEl = document.getElementById("viz-topic-map");
    if (!svgEl) return;
    var nodes = [];
    var links = [];
    var topics = {};

    works.forEach(function (w) {
      var title = siteTitleByDoi[normDoi(w.doi)] || w.title;
      var pid = "paper-" + w.id;
      var kept = (w.topics || []).filter(function (t) { return t.score >= MIN_TOPIC_SCORE; });
      if (!kept.length && w.topics && w.topics.length) kept = [w.topics[0]];
      nodes.push({ id: pid, kind: "paper", title: title, year: w.year, r: 6, cls: "viz-node--paper", aria: title + " (" + w.year + ")" });
      kept.forEach(function (t) {
        if (!topics[t.id]) {
          topics[t.id] = { id: t.id, kind: "topic", label: t.name, field: t.field, subfield: t.subfield, domain: t.domain, papers: [] };
        }
        topics[t.id].papers.push(title);
        links.push({ source: pid, target: t.id, width: 1 + 2 * t.score });
      });
    });

    Object.keys(topics).forEach(function (k) {
      var t = topics[k];
      t.r = 7 + 5 * t.papers.length;
      t.showLabel = true;
      t.labelPad = 18;
      t.collide = Math.max(t.r + 18, t.label.length * 3.2);
      t.cls = "viz-node--topic " + (t.domain === "Physical Sciences" ? "viz-s2" : "viz-s1");
      t.aria = t.label + ", " + t.field + ", " + t.papers.length + " paper(s)";
      nodes.push(t);
    });

    forceGraph(svgEl, nodes, links, {
      height: window.innerWidth < 600 ? 520 : 460,
      linkDistance: 45,
      charge: -200,
      tip: function (d) {
        if (d.kind === "paper") {
          return "<strong>" + escapeHtml(d.title) + "</strong><br>" + d.year;
        }
        return (
          "<strong>" + escapeHtml(d.label) + "</strong><br>" +
          escapeHtml(d.field) + " › " + escapeHtml(d.subfield) + "<br>" +
          d.papers.length + (d.papers.length === 1 ? " paper" : " papers")
        );
      }
    });

    var tbody = document.querySelector("#viz-topic-table tbody");
    if (tbody) {
      tbody.innerHTML = Object.keys(topics)
        .map(function (k) { return topics[k]; })
        .sort(function (a, b) { return b.papers.length - a.papers.length || a.label.localeCompare(b.label); })
        .map(function (t) {
          return "<tr><td>" + escapeHtml(t.label) + "</td><td>" + escapeHtml(t.field) + "</td><td>" + t.papers.map(escapeHtml).join("<br>") + "</td></tr>";
        })
        .join("");
    }
  }

  /* ---------- co-authorship network ---------- */
  function renderCoauthors() {
    var svgEl = document.getElementById("viz-coauthor-map");
    if (!svgEl) return;
    var me = DATA.me;
    var people = {};
    var pairs = {};

    DATA.publications.forEach(function (p) {
      var authors = (p.authors || []).filter(Boolean);
      authors.forEach(function (a) {
        (people[a] = people[a] || { id: a, papers: [] }).papers.push(p.title + " (" + p.year + ")");
      });
      for (var i = 0; i < authors.length; i++) {
        for (var j = i + 1; j < authors.length; j++) {
          var key = [authors[i], authors[j]].sort().join("||");
          pairs[key] = (pairs[key] || 0) + 1;
        }
      }
    });

    var joint = function (name) {
      var key = [me, name].sort().join("||");
      return pairs[key] || 0;
    };

    var nodes = Object.keys(people).map(function (name) {
      var isMe = name === me;
      var n = isMe ? people[name].papers.length : joint(name);
      return {
        id: name,
        label: name,
        isMe: isMe,
        joint: n,
        papers: people[name].papers,
        r: isMe ? 16 : 5 + 3 * n,
        showLabel: isMe || n >= 2,
        labelPad: isMe || n >= 2 ? 30 : 6,
        cls: isMe ? "viz-node--me" : "viz-node--coauthor",
        aria: isMe ? name : name + ", " + n + " joint paper(s)"
      };
    });

    var links = Object.keys(pairs).map(function (key) {
      var ab = key.split("||");
      var touchesMe = ab[0] === me || ab[1] === me;
      return { source: ab[0], target: ab[1], n: pairs[key], touchesMe: touchesMe, width: touchesMe ? 1 + pairs[key] : 0.6, cls: touchesMe ? "" : "is-faint" };
    });

    forceGraph(svgEl, nodes, links, {
      height: window.innerWidth < 600 ? 520 : 480,
      linkDistance: function (l) { return l.touchesMe ? 150 - 25 * l.n : 70; },
      linkStrength: function (l) { return l.touchesMe ? 0.7 : 0.06; },
      charge: -320,
      tip: function (d) {
        var head = "<strong>" + escapeHtml(d.label) + "</strong><br>";
        if (d.isMe) return head + d.papers.length + " papers";
        var shared = d.papers.filter(function () { return true; });
        return head + d.joint + (d.joint === 1 ? " joint paper" : " joint papers") + "<br><span class=\"viz-tip-list\">" + shared.map(escapeHtml).join("<br>") + "</span>";
      }
    });
    d3.select(svgEl).selectAll(".viz-links line").classed("is-faint", function (d) { return d.cls === "is-faint"; });

    var tbody = document.querySelector("#viz-coauthor-table tbody");
    if (tbody) {
      tbody.innerHTML = nodes
        .filter(function (n) { return !n.isMe; })
        .sort(function (a, b) { return b.joint - a.joint || a.label.localeCompare(b.label); })
        .map(function (n) { return "<tr><td>" + escapeHtml(n.label) + "</td><td>" + n.joint + "</td></tr>"; })
        .join("");
    }
  }

  /* ---------- boot ---------- */
  var currentWorks = DATA.snapshot.works;

  function renderAll() {
    renderTopicMap(currentWorks);
    renderCoauthors();
  }

  renderMetrics(DATA.snapshot.metrics, "as of " + DATA.snapshot.as_of);
  renderAll();

  // Re-layout on width change (debounced).
  var lastW = window.innerWidth;
  var t;
  window.addEventListener("resize", function () {
    clearTimeout(t);
    t = setTimeout(function () {
      if (Math.abs(window.innerWidth - lastW) > 40) {
        lastW = window.innerWidth;
        renderAll();
      }
    }, 250);
  });

  // Live refresh from OpenAlex; keep the snapshot if anything fails.
  Promise.all([
    fetch(API + "/authors/" + DATA.openalexAuthor).then(function (r) { if (!r.ok) throw r; return r.json(); }),
    fetch(API + "/works?filter=author.id:" + DATA.openalexAuthor + "&per_page=50&select=id,title,doi,publication_year,cited_by_count,topics").then(function (r) { if (!r.ok) throw r; return r.json(); })
  ])
    .then(function (res) {
      var a = res[0];
      var s = a.summary_stats || {};
      renderMetrics(
        { h_index: s.h_index, i10_index: s.i10_index, cited_by_count: a.cited_by_count, works_count: a.works_count },
        "updated live"
      );
      var works = (res[1].results || []).map(function (w) {
        return {
          id: w.id.split("/").pop(),
          title: w.title,
          doi: w.doi,
          year: w.publication_year,
          topics: (w.topics || []).map(function (t) {
            return { id: t.id.split("/").pop(), name: t.display_name, score: t.score, subfield: t.subfield.display_name, field: t.field.display_name, domain: t.domain.display_name };
          })
        };
      });
      var sig = function (ws) { return ws.map(function (w) { return w.id + ":" + w.topics.map(function (t) { return t.id; }).join(","); }).sort().join("|"); };
      if (works.length && sig(works) !== sig(currentWorks)) {
        currentWorks = works;
        renderTopicMap(currentWorks);
      }
    })
    .catch(function () {
      /* offline or rate-limited: snapshot stays */
    });
})();
