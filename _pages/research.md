---
layout: archive
title: "Research"
permalink: /research/
author_profile: true
---

{% include base_path %}

Research interests
======
* Machine learning and AI
* Cybersecurity and computer vision
* Financial technologies (FinTech)

Research metrics
======
<div class="viz-root">
  <div class="rm-tiles" id="rm-tiles" aria-live="polite">
    <div class="rm-tile"><span class="rm-tile__value" data-metric="h_index">{{ site.data.openalex.metrics.h_index }}</span><span class="rm-tile__label">h-index</span></div>
    <div class="rm-tile"><span class="rm-tile__value" data-metric="i10_index">{{ site.data.openalex.metrics.i10_index }}</span><span class="rm-tile__label">i10-index</span></div>
    <div class="rm-tile"><span class="rm-tile__value" data-metric="cited_by_count">{{ site.data.openalex.metrics.cited_by_count }}</span><span class="rm-tile__label">Citations</span></div>
    <div class="rm-tile"><span class="rm-tile__value" data-metric="works_count">{{ site.data.openalex.metrics.works_count }}</span><span class="rm-tile__label">Indexed works</span></div>
  </div>
  <p class="viz-source">Source: <a href="https://openalex.org/authors/A5114314796">OpenAlex</a> · <span id="rm-asof">as of {{ site.data.openalex.as_of }}</span></p>
</div>

Topic map
======
<div class="viz-root">
  <p class="viz-caption">How my papers connect to research topics. Topics are OpenAlex classifications; circle size shows how many of my papers fall under a topic. Hover or tap a node for details, drag to rearrange.</p>
  <div class="viz-legend" aria-hidden="true">
    <span class="viz-legend__item"><span class="viz-swatch viz-swatch--s1"></span>Social Sciences</span>
    <span class="viz-legend__item"><span class="viz-swatch viz-swatch--s2"></span>Physical Sciences</span>
    <span class="viz-legend__item"><span class="viz-swatch viz-swatch--paper"></span>Paper</span>
  </div>
  <div class="viz-frame"><svg id="viz-topic-map" role="img" aria-label="Network of papers and their research topics"></svg></div>
  <details class="viz-table">
    <summary>View as table</summary>
    <table id="viz-topic-table"><thead><tr><th>Topic</th><th>Field</th><th>Papers</th></tr></thead><tbody></tbody></table>
  </details>
</div>

Co-authorship network
======
<div class="viz-root">
  <p class="viz-caption">Everyone I have published with. Circle size shows the number of joint papers; lines link authors who wrote a paper together. Hover or tap a name to see shared papers.</p>
  <div class="viz-frame"><svg id="viz-coauthor-map" role="img" aria-label="Co-authorship network"></svg></div>
  <details class="viz-table">
    <summary>View as table</summary>
    <table id="viz-coauthor-table"><thead><tr><th>Co-author</th><th>Joint papers</th></tr></thead><tbody></tbody></table>
  </details>
</div>

<div class="viz-tooltip" id="viz-tooltip" role="tooltip" hidden></div>

Research projects
======
* **Junior Research Assistant**, L.N. Gumilyov Eurasian National University, Sep 2025 – Dec 2025
  * Applying fuzzy logic and computer science to study imbalances in inter-industry linkages of the national economy of Kazakhstan
  * Reviewed scientific literature and systematized research findings

{% capture pubs_json %}[{% assign pubs = site.publications | sort: "date" | reverse %}{% for p in pubs %}{"title":{{ p.title | jsonify }},"year":{{ p.date | date: "%Y" }},"doi":{{ p.paperurl | jsonify }},"authors":{{ p.authors | jsonify }}}{% unless forloop.last %},{% endunless %}{% endfor %}]{% endcapture %}
<script>
  window.RESEARCH_DATA = {
    me: {{ site.author.name | jsonify }},
    openalexAuthor: "A5114314796",
    snapshot: {{ site.data.openalex | jsonify }},
    publications: {{ pubs_json | strip }}
  };
</script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>
<script src="{{ base_path }}/assets/js/research-viz.js"></script>
