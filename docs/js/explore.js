// Explore page: real 2022-23 county data in three linked views (map with a detail card, a
// comparison with counties of similar size, and a funnel plot). Selecting a county in any view
// selects it in all of them.

const { meta, rows: raw } = window.EXPLORE_DATA;
const rows = raw.map((d) => Object.assign({ est: d.rate }, d)).sort((a, b) => a.rate - b.rate);
const byName = new Map(rows.map((d) => [d.county, d]));
const tooltip = makeTooltip();
const DEFAULT_COUNTY = "Los Angeles";  // the most populous county, so the page opens on a familiar case
let selected = DEFAULT_COUNTY;

// Value-suppressing uncertainty palette: one hue, darker for higher rates. Bins merge and fade
// toward gray as the interval widens (Correll, Moritz, and Heer 2018).
const PALETTE = {
  more_certain: [[0.90, "#dbe6f1", "Below 90%"], [0.95, "#9fbfdc", "90 to 95%"], [0.98, "#5a8fc0", "95 to 98%"], [Infinity, "#23548a", "98% or more"]],
  less_certain: [[0.95, "#c3cdd8", "Below 95%"], [Infinity, "#7f90a3", "95% or more"]],
  uncertain: [[Infinity, "#a3a9b0", "Any value"]],
};
const TIER_NAMES = { more_certain: "More certain", less_certain: "Less certain", uncertain: "Uncertain" };
const colorFor = (d) => PALETTE[d.tier].find(([cut]) => d.rate < cut)[1];

const PUBLISHED = [
  ["exact", "#23548a", "Exact count"],
  ["range_only", "#7fa6cc", "Only a range, such as \"95% or more\""],
  ["suppressed_small", "#c8d3df", "Too few children to publish"],
  ["did_not_report", "#e3e7ec", "Did not report"],
];
const FUNNEL_TEXT = {
  below: "Below the funnel: lower than 95% by more than chance can explain",
  within: "Inside the funnel: could truly be at 95%",
  above: "Above the funnel: higher than 95% by more than chance can explain",
};

function tooltipHtml(d) {
  return `<b>${d.county}</b><br>${fmt.pct1(d.rate)} of ${fmt.int(d.children)} kindergartners` +
    `<br>Range of likely values: ${fmt.pct1(d.lo)} to ${fmt.pct1(d.hi)}`;
}

function select(name) {
  if (!byName.has(name)) return;
  selected = name;
  document.getElementById("county-select").value = selected;
  renderAll();
}

// Opening summary, written from the data so that the text and the numbers agree
function renderSummary() {
  const p = meta.schools_published;
  document.getElementById("summary").textContent =
    `In the 2022-23 school year, ${fmt.pct1(meta.state_rate)} of the ${fmt.int(meta.children)} kindergartners in California's reporting schools ` +
    `had two doses of the measles, mumps, and rubella (MMR) vaccine, and ${meta.n_below_target} of the ${meta.n_counties} counties were below the ` +
    `95% target. A county's rate does not say how far it can be trusted. A small county's number can move several points by chance, and only ` +
    `${fmt.int(p.exact)} of the state's ${fmt.int(meta.schools_total)} schools (${fmt.pct0(p.exact / meta.schools_total)}) published an exact count. ` +
    `Each view below shows a county's rate together with how reliable it is.`;
  const ex = (name) => { const d = byName.get(name); return `${fmt.pct1(d.rate)}, ${fmt.int(d.children)} kindergartners`; };
  document.querySelectorAll("[data-fill]").forEach((el) => {
    el.textContent = ex(el.dataset.fill);
  });
}

// Detail card for the selected county
function renderDetail() {
  const d = byName.get(selected);
  const counts = d.schools;
  const total = d3.sum(Object.values(counts));
  const stack = PUBLISHED.map(([k, c]) => `<div style="flex:${counts[k] || 0};background:${c}"></div>`).join("");
  const legend = PUBLISHED.map(([k, c, label]) =>
    `<span><i class="legend-swatch" style="background:${c}"></i>${label}</span><span>${fmt.int(counts[k] || 0)}</span>`).join("");
  document.getElementById("detail").innerHTML = `
    <div class="name">${d.county} County</div>
    <div><span class="big">${fmt.pct1(d.rate)}</span> <span class="muted">of ${fmt.int(d.children)} kindergartners have 2 MMR doses</span></div>
    <div class="row"><span>Range of likely values</span><span>${fmt.pct1(d.lo)} to ${fmt.pct1(d.hi)}</span></div>
    <div class="row"><span>Certainty on the map</span><span>${TIER_NAMES[d.tier]}</span></div>
    <div class="row"><span>Compared with the target</span><span>${FUNNEL_TEXT[d.funnel]}</span></div>
    <h3>How the ${total === 1 ? "school's value was" : `${fmt.int(total)} schools' values were`} published</h3>
    <div class="stack" aria-hidden="true">${stack}</div>
    <div class="stack-legend">${legend}</div>`;
}

// Map
function renderMap() {
  const W = 470, H = 520;
  const features = window.CA_COUNTIES.features;
  const projection = d3.geoConicEqualArea().parallels([34, 40.5]).rotate([120, 0])
    .fitSize([W, H], { type: "FeatureCollection", features });
  const path = d3.geoPath(projection);
  const root = d3.select("#map");
  root.selectAll("*").remove();
  const svg = root.append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
    .attr("aria-label", "Map of California counties colored by kindergarten MMR rate, faded to gray where the estimate is uncertain");
  svg.selectAll("path").data(features).join("path")
    .attr("class", (f) => "map-county" + (f.properties.name === selected ? " selected" : ""))
    .attr("d", path)
    .attr("fill", (f) => (byName.has(f.properties.name) ? colorFor(byName.get(f.properties.name)) : "#eee"))
    .on("click", (e, f) => select(f.properties.name))
    .on("mousemove", (e, f) => byName.has(f.properties.name) && tooltip.show(e, tooltipHtml(byName.get(f.properties.name))))
    .on("mouseleave", () => tooltip.hide());
  svg.selectAll("path.selected").raise();
  renderMapLegend();
}

function renderMapLegend() {
  const cell = 62, x0 = 92, W = x0 + cell * 4 + 4;
  const root = d3.select("#map-legend");
  root.selectAll("*").remove();
  const svg = root.append("svg").attr("viewBox", `0 0 ${W} 102`).style("max-width", "380px").attr("role", "img")
    .attr("aria-label", "Legend: four shades for more certain estimates, two merged shades for less certain, one gray for uncertain");
  const spans = { more_certain: 1, less_certain: 2, uncertain: 4 };
  Object.keys(PALETTE).forEach((tier, j) => {
    const yy = j * 26;
    svg.append("text").attr("x", x0 - 8).attr("y", yy + 13).attr("text-anchor", "end").attr("font-size", 11.5).attr("fill", "var(--ink-2)").text(TIER_NAMES[tier]);
    PALETTE[tier].forEach(([, color], i) => {
      const w = cell * spans[tier];
      svg.append("rect").attr("x", x0 + i * w + 1).attr("y", yy).attr("width", w - 2).attr("height", 18).attr("fill", color);
    });
  });
  ["< 90%", "90–95%", "95–98%", "98%+"].forEach((t, i) =>
    svg.append("text").attr("x", x0 + i * cell + cell / 2).attr("y", 96).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", "var(--ink-3)").text(t));
}

// Comparison with counties of similar size. Counties with similar numbers of kindergartners
// have intervals of similar width, so their rates can be compared on equal terms.
function renderPeers() {
  const d = byName.get(selected);
  const group = [d, ...d.peers.map((p) => byName.get(p))].sort((a, b) => a.rate - b.rate);
  const sizes = group.map((g) => g.children);
  document.getElementById("peers-intro").textContent =
    `${d.county} County and the ${d.peers.length} counties closest to it in number of kindergartners ` +
    `(${fmt.int(d3.min(sizes))} to ${fmt.int(d3.max(sizes))}), from the lowest rate to the highest. Counties of similar size have ` +
    `ranges of similar width, so their rates can be compared on equal terms. Click any county to compare it with counties of its own size.`;
  drawDotPlot(document.getElementById("peers"), {
    rows: group, target: meta.target, showInterval: true, selected,
    refLines: [{ value: meta.state_rate, label: `Statewide ${fmt.pct1(meta.state_rate)}` }],
    columns: [{ head: "Kindergartners", width: 110, value: (g) => fmt.int(g.children) }],
    onSelect: select, tooltip, tooltipHtml,
    ariaLabel: `${d.county} County and the ${d.peers.length} counties closest to it in size, ranked by kindergarten MMR rate, each with a range of likely values`,
  });
}

// Funnel plot. The funnel is the 95% limit around the target, the same level as each county's
// range of likely values, so the two views agree about every county.
function renderFunnel() {
  const W = 1040, H = 450, m = { l: 56, r: 24, t: 30, b: 46 };
  const x = d3.scaleLog().domain([5, 200000]).range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain([0.75, 1]).range([H - m.b, m.t]).clamp(true);
  const p0 = meta.target, z = meta.funnel_z;
  const root = d3.select("#funnel");
  root.selectAll("*").remove();
  const svg = root.append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
    .attr("aria-label", "Funnel plot of county MMR rate against number of kindergartners, with a funnel showing how far from 95% chance alone could move a county of each size");

  const xt = [10, 100, 1000, 10000, 100000];
  svg.append("g").attr("class", "grid").selectAll("line").data(xt).join("line")
    .attr("x1", x).attr("x2", x).attr("y1", m.t).attr("y2", H - m.b);
  svg.append("g").attr("class", "grid").selectAll("line.h").data([0.75, 0.8, 0.85, 0.9, 1]).join("line")
    .attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b + 4})`)
    .call(d3.axisBottom(x).tickValues(xt).tickFormat(fmt.int).tickSize(0));
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l - 6},0)`)
    .call(d3.axisLeft(y).tickValues([0.75, 0.8, 0.85, 0.9, 0.95, 1]).tickFormat(fmt.pct0).tickSize(0));
  svg.append("text").attr("class", "funnel-note").attr("x", W - m.r).attr("y", H - 6).attr("text-anchor", "end")
    .text("Kindergartners in the county (log scale)");
  svg.append("text").attr("class", "funnel-note").attr("x", m.l - 6).attr("y", 12).attr("text-anchor", "end")
    .text("Rate");

  const ns = d3.range(Math.log(5), Math.log(200000), 0.02).map(Math.exp);
  const se = (n) => Math.sqrt(p0 * (1 - p0) / n);
  // Draw each edge only where it lies inside the plotted range of 75% to 100%.
  const lower = d3.line().defined((n) => p0 - z * se(n) >= 0.75).x(x).y((n) => y(p0 - z * se(n)));
  const upper = d3.line().defined((n) => p0 + z * se(n) <= 1).x(x).y((n) => y(p0 + z * se(n)));
  svg.append("path").attr("class", "funnel-limit").attr("d", lower(ns));
  svg.append("path").attr("class", "funnel-limit").attr("d", upper(ns));
  svg.append("line").attr("class", "target-line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(p0)).attr("y2", y(p0));
  svg.append("text").attr("class", "ref-label").attr("x", m.l + 4).attr("y", y(p0) + 15).text("95% target");
  svg.append("text").attr("class", "funnel-note").attr("x", x(26)).attr("y", y(0.795)).text("Lower edge of the funnel");

  const fill = { below: "#23548a", within: "#8fa3b8", above: "#b3c0cd" };
  const pts = svg.append("g").selectAll("circle").data(rows).join("circle")
    .attr("cx", (d) => x(d.children)).attr("cy", (d) => y(d.rate)).attr("r", (d) => (d.county === selected ? 7 : 5))
    .attr("fill", (d) => fill[d.funnel]).attr("stroke", (d) => (d.county === selected ? "var(--ink)" : "#fff")).attr("stroke-width", (d) => (d.county === selected ? 2 : 1.2))
    .style("cursor", "pointer")
    .on("click", (e, d) => select(d.county))
    .on("mousemove", (e, d) => tooltip.show(e, `${tooltipHtml(d)}<br>${FUNNEL_TEXT[d.funnel]}`))
    .on("mouseleave", () => tooltip.hide());
  pts.filter((d) => d.county === selected).raise();
  // Label the counties below the funnel, the two examples in the text, and the selected county.
  const examples = new Set(["Siskiyou", "Yuba"]);
  const labeled = rows.filter((d) => d.funnel === "below" || examples.has(d.county) || d.county === selected);
  // A few labels sit to the left of their dot so that neighboring labels do not overlap.
  const leftLabels = new Set(["Siskiyou", "Calaveras", "San Bernardino"]);
  svg.append("g").selectAll("text").data(labeled).join("text")
    .attr("class", (d) => (examples.has(d.county) ? "funnel-example" : null))
    .attr("x", (d) => x(d.children) + (leftLabels.has(d.county) ? -8 : 8)).attr("y", (d) => y(d.rate) + ({ Siskiyou: -3, Calaveras: 9, "San Bernardino": 14 }[d.county] ?? 4))
    .attr("text-anchor", (d) => (leftLabels.has(d.county) ? "end" : "start"))
    .attr("font-size", 11.5).attr("fill", "var(--ink)").attr("font-weight", (d) => (d.county === selected || examples.has(d.county) ? 700 : 400))
    .text((d) => d.county);
}

// Table of all 58 counties, sortable by name, rate, or size
const sortState = { key: "rate", dir: 1 };
function renderTable() {
  const sorted = rows.slice().sort((a, b) => sortState.dir * d3.ascending(a[sortState.key], b[sortState.key]));
  d3.select("#data-table tbody").selectAll("tr").data(sorted, (d) => d.county).join("tr").html((d) =>
    `<td>${d.county}</td><td>${fmt.pct1(d.rate)}</td><td>${fmt.pct1(d.lo)} to ${fmt.pct1(d.hi)}</td><td>${fmt.int(d.children)}</td>` +
    `<td>${d.schools.exact}</td><td>${d.schools.range_only}</td><td>${d.schools.suppressed_small}</td><td>${d.schools.did_not_report}</td>`)
    .order();
  document.querySelectorAll("#data-table th.sortable").forEach((th) => {
    if (th.dataset.key === sortState.key) th.setAttribute("aria-sort", sortState.dir > 0 ? "ascending" : "descending");
    else th.removeAttribute("aria-sort");
  });
}
document.querySelectorAll("#data-table th.sortable").forEach((th) => {
  const sortBy = () => {
    sortState.dir = sortState.key === th.dataset.key ? -sortState.dir : 1;
    sortState.key = th.dataset.key;
    renderTable();
  };
  th.addEventListener("click", sortBy);
  th.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sortBy(); } });
});

function renderAll() {
  renderDetail();
  renderMap();
  renderPeers();
  renderFunnel();
}

const picker = document.getElementById("county-select");
rows.slice().sort((a, b) => d3.ascending(a.county, b.county)).forEach((d) => picker.add(new Option(d.county, d.county)));
picker.value = selected;
picker.addEventListener("change", (e) => select(e.target.value));

renderSummary();
renderTable();
renderAll();
