// Shared helpers for both pages. Loaded as a classic script after D3.

const fmt = {
  pct1: d3.format(".1%"),
  pct0: d3.format(".0%"),
  int: d3.format(","),
};

// One tooltip element per page, positioned near the pointer.
function makeTooltip() {
  const tip = d3.select("body").append("div").attr("class", "tooltip").attr("role", "status");
  return {
    show(event, html) {
      tip.html(html).style("opacity", 1);
      const pad = 14, box = tip.node().getBoundingClientRect();
      let x = event.pageX + pad, y = event.pageY + pad;
      if (x + box.width > window.scrollX + window.innerWidth - 8) x = event.pageX - box.width - pad;
      tip.style("left", `${x}px`).style("top", `${y}px`);
    },
    hide() { tip.style("opacity", 0); },
  };
}

// A small zigzag on the axis line that marks where the scale was cut, with a note under it.
function drawAxisBreak(svg, x, y, note) {
  svg.append("path")
    .attr("d", `M${x - 7},${y} l3,-4 l4,8 l4,-8 l3,4`)
    .attr("fill", "none").attr("stroke", "var(--ink-2)").attr("stroke-width", 1.2);
  if (note) svg.append("text").attr("class", "break-note").attr("x", x + 12).attr("y", y + 16).text(note);
}

// Ranked dot plot shared by the explore page and the experiment stimulus.
// options: rows (with county, est, lo, hi), domain, target, refLines (array of {value, label}),
// showInterval, columns (array of {head, value(d), width}), tagFor(d) -> string or null,
// truthFor(d) -> number or null, selected (county name, highlighted), focus (county name: every
// other row is dimmed), onSelect(county), tooltip.
function drawDotPlot(container, options) {
  const o = Object.assign({ domain: [0.75, 1], rowHeight: 24, nameWidth: 118, tagWidth: 0, columns: [], width: 1040, refLines: [] }, options);
  const colWidth = d3.sum(o.columns, (c) => c.width);
  const top = 32, bottom = 46, H = top + o.rows.length * o.rowHeight + bottom;
  const x0 = o.nameWidth + o.tagWidth + 12, x1 = o.width - colWidth - 18;
  const x = d3.scaleLinear().domain(o.domain).range([x0, x1]).clamp(true);
  const y = (i) => top + i * o.rowHeight + o.rowHeight / 2;
  const yEnd = H - bottom + 2;

  const root = d3.select(container);
  root.selectAll("*").remove();
  const svg = root.append("svg").attr("viewBox", `0 0 ${o.width} ${H}`).attr("role", "img")
    .attr("aria-label", o.ariaLabel || "Ranked dot plot of county estimates");

  // Alternate row shading helps the eye follow a row from the name to its mark.
  svg.append("g").selectAll("rect").data(o.rows).join("rect")
    .attr("class", (d) => (d.county === o.selected ? "row-selected" : "row-band"))
    .attr("x", 0).attr("width", o.width).attr("y", (_, i) => y(i) - o.rowHeight / 2).attr("height", o.rowHeight)
    .attr("display", (d, i) => (d.county === o.selected || i % 2 === 0 ? null : "none"));

  const ticks = d3.range(o.domain[0], o.domain[1] + 1e-9, 0.05);
  svg.append("g").attr("class", "grid").selectAll("line").data(ticks).join("line")
    .attr("x1", x).attr("x2", x).attr("y1", top - 4).attr("y2", yEnd);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${top - 10})`)
    .call(d3.axisTop(x).tickValues(ticks).tickFormat(fmt.pct0).tickSize(0));
  svg.append("line").attr("x1", x0).attr("x2", x1).attr("y1", yEnd).attr("y2", yEnd).attr("stroke", "var(--line-2)");
  drawAxisBreak(svg, x0, yEnd, `Axis starts at ${fmt.pct0(o.domain[0])}, not 0, so that differences of a few points near the target stay visible.`);

  svg.append("line").attr("class", "target-line").attr("x1", x(o.target)).attr("x2", x(o.target)).attr("y1", top - 4).attr("y2", yEnd);
  svg.append("text").attr("class", "ref-label").attr("x", x(o.target) - 4).attr("y", yEnd + 30).attr("text-anchor", "end").text(`${fmt.pct0(o.target)} target`);
  o.refLines.forEach((r) => {
    svg.append("line").attr("class", "state-line").attr("x1", x(r.value)).attr("x2", x(r.value)).attr("y1", top - 4).attr("y2", yEnd);
    svg.append("text").attr("class", "ref-label").attr("x", x(r.value) + 4).attr("y", yEnd + 30).text(r.label);
  });

  let cx = o.width - colWidth;
  o.columns.forEach((c) => {
    c.x = cx; cx += c.width;
    svg.append("text").attr("class", "col-head").attr("x", c.x + c.width - 8).attr("y", top - 12).attr("text-anchor", "end").text(c.head);
  });

  const row = svg.append("g").selectAll("g").data(o.rows).join("g")
    .attr("transform", (_, i) => `translate(0,${y(i)})`)
    .attr("class", (d) => (o.focus && d.county !== o.focus ? "dim" : null));
  row.append("rect").attr("class", "row-hit").attr("x", 0).attr("width", o.width).attr("y", -o.rowHeight / 2).attr("height", o.rowHeight)
    .style("cursor", o.onSelect ? "pointer" : "default")
    .on("click", (e, d) => o.onSelect && o.onSelect(d.county))
    .on("mousemove", (e, d) => o.tooltip && o.tooltip.show(e, o.tooltipHtml(d)))
    .on("mouseleave", () => o.tooltip && o.tooltip.hide());
  row.append("text").attr("class", (d) => "county-label" + (d.county === o.selected || d.county === o.focus ? " selected" : ""))
    .attr("x", o.nameWidth - 6).attr("y", 4).attr("text-anchor", "end").attr("pointer-events", "none").text((d) => d.county);

  if (o.tagFor) {
    const tagged = row.filter((d) => o.tagFor(d));
    const g = tagged.append("g").attr("class", "tag").attr("pointer-events", "none");
    g.append("rect").attr("x", o.nameWidth + 2).attr("y", -7.5).attr("width", o.tagWidth - 8).attr("height", 15).attr("rx", 3);
    g.append("text").attr("x", o.nameWidth + 8).attr("y", 3.5).text((d) => o.tagFor(d));
  }
  if (o.showInterval) {
    row.append("line").attr("class", "interval").attr("pointer-events", "none")
      .attr("x1", (d) => x(d.lo)).attr("x2", (d) => x(d.hi));
    // An interval that runs past the left edge of the axis ends in an arrowhead.
    row.filter((d) => d.lo < o.domain[0]).append("path").attr("pointer-events", "none")
      .attr("d", `M${x0 - 1},0 l7,-4.5 l0,9 z`).attr("fill", "var(--interval)");
  }
  if (o.truthFor) {
    row.append("circle").attr("class", "truth").attr("pointer-events", "none").attr("cx", (d) => x(o.truthFor(d))).attr("r", 5.5);
  }
  row.append("circle").attr("class", "estimate").attr("pointer-events", "none").attr("cx", (d) => x(d.est)).attr("r", 4.5);
  o.columns.forEach((c) => {
    row.append("text").attr("class", "col-text").attr("pointer-events", "none")
      .attr("x", c.x + c.width - 8).attr("y", 4).attr("text-anchor", "end").text((d) => c.value(d));
  });
  return svg;
}
