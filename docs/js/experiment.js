// Experiment page: the stimulus for a 3 by 2 between-subjects design (disclosure: none, text,
// or visual interval; automated-cleaning label: off or on). The numbers are simulated so that
// the reliability of every estimate is known. Every condition uses the same chart geometry, so
// conditions differ only in the manipulated element.
//
// The participant task has two steps on the same chart of 12 counties:
//   1. choose the county most likely to be below the target (all rows active)
//   2. rate trust in each county's number, one county per screen (that row highlighted)
// A final question asks about trust in the source, which can change separately from trust in
// the numbers (van der Bles et al. 2020).

const { meta, rows: raw } = window.EXPERIMENT_DATA;
const rows = raw.filter((d) => d.stimulus).sort((a, b) => a.est - b.est);
const tooltip = makeTooltip();

const DISCLOSURE_ORDER = ["none", "text", "interval"];
const DISCLOSURE_NAMES = { none: "No disclosure", text: "Text disclosure", interval: "Visual interval" };
const SCALE = [1, 2, 3, 4, 5, 6, 7];
const params = new URLSearchParams(window.location.search);
const condition = {
  disclosure: DISCLOSURE_ORDER.includes(params.get("disclosure")) ? params.get("disclosure") : "none",
  label: params.get("label") === "on" ? "on" : "off",
  researcher: params.get("researcher") === "1",
};

// Rating order: a fixed shuffle in this prototype (the study would shuffle per participant).
function seededShuffle(items, seed) {
  let s = seed >>> 0;
  const rand = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const RATING_ORDER = seededShuffle(rows.map((d) => d.county), meta.seed);

const state = { step: "choose", choice: null, index: 0, ratings: {}, source: null };
if (params.get("step") === "rate") { state.step = "rate"; state.choice = rows[0].county; }

function renderLegend() {
  const items = [
    '<span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="4.5" fill="#23548a"/></svg>Estimate</span>',
  ];
  if (condition.disclosure === "interval") {
    items.push('<span><svg width="28" height="12" aria-hidden="true"><line x1="2" x2="26" y1="6" y2="6" stroke="#9fbfdc" stroke-width="3" stroke-linecap="round"/></svg>Range of likely values</span>');
  }
  items.push('<span><svg width="22" height="12" aria-hidden="true"><line x1="2" x2="20" y1="6" y2="6" stroke="#5a6370" stroke-width="1.5" stroke-dasharray="6 4"/></svg>95% target</span>');
  if (condition.label === "on") {
    items.push('<span><svg width="18" height="12" aria-hidden="true"><rect x="1" y="1" width="16" height="10" rx="2" fill="#fff" stroke="#9aa3ad"/></svg>Records for this county were processed by an automated cleaning step</span>');
  }
  if (condition.researcher) {
    items.push('<span><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5.2" fill="none" stroke="#b45309" stroke-width="1.6"/></svg>True rate (researcher view only)</span>');
  }
  document.getElementById("legend").innerHTML = items.join("");
}

function tooltipHtml(d) {
  let s = `<b>${d.county}</b><br>Estimate: ${fmt.pct1(d.est)}`;
  if (condition.disclosure === "interval") s += `<br>Range of likely values: ${fmt.pct1(d.lo)} to ${fmt.pct1(d.hi)}`;
  if (condition.disclosure !== "none") s += `<br>${d.children ? fmt.int(d.children) + " children" : "No school reported"}, ${d.unreported} of ${d.schools} schools not reporting`;
  if (condition.label === "on" && d.cleaned) s += "<br>Records processed by automated cleaning";
  if (condition.researcher) s += `<br><i>True rate: ${fmt.pct1(d.truth)}</i>`;
  return s;
}

function renderChart() {
  const text = condition.disclosure !== "none";
  const rating = state.step === "rate";
  const after = state.step === "source" || state.step === "done";
  const current = rating ? RATING_ORDER[state.index] : null;
  drawDotPlot(document.getElementById("stimulus"), {
    rows, target: meta.target,
    showInterval: condition.disclosure === "interval",
    tagWidth: 132,
    tagFor: (d) => (condition.label === "on" && d.cleaned ? "Automated cleaning" : null),
    truthFor: condition.researcher ? (d) => d.truth : null,
    columns: [
      { head: text ? "Children" : "", width: 92, value: (d) => (!text ? "" : d.children ? fmt.int(d.children) : "None") },
      { head: text ? "Schools not reporting" : "", width: 150, value: (d) => (text ? `${fmt.int(d.unreported)} of ${fmt.int(d.schools)}` : "") },
    ],
    selected: rating ? current : state.choice,
    focus: after ? "__none__" : current,
    onSelect: state.step === "choose" ? (c) => { state.choice = c; render(); } : null,
    tooltip, tooltipHtml,
    ariaLabel: "Twelve counties ranked by estimated kindergarten MMR rate",
  });
}

function renderTask() {
  const progress = document.getElementById("progress");
  const task = document.getElementById("task");
  const response = document.getElementById("response");
  if (state.step === "choose") {
    progress.textContent = "Step 1 of 2";
    task.textContent = "Which county is most likely to be below the 95% vaccination target? Click a county to choose it.";
    response.innerHTML = `<div class="step-actions">
      <button type="button" class="btn" id="next" ${state.choice ? "" : "disabled"}>Next</button>
      <span class="choice-note">${state.choice ? `You chose ${state.choice}.` : "No county chosen yet."}</span></div>`;
    document.getElementById("next").addEventListener("click", () => { state.step = "rate"; state.index = 0; render(); });
  } else if (state.step === "rate") {
    const county = RATING_ORDER[state.index];
    const value = state.ratings[county];
    progress.textContent = `Step 2 of 2: county ${state.index + 1} of ${RATING_ORDER.length}`;
    task.textContent = `How much do you trust the number shown for ${county}?`;
    const options = SCALE.map((v) =>
      `<label><input type="radio" name="trust" value="${v}" ${value === v ? "checked" : ""}>${v}</label>`).join("");
    response.innerHTML = `<div class="rating" role="radiogroup" aria-label="Trust in the number for ${county}">
        <span class="end">Not at all</span>${options}<span class="end">Completely</span></div>
      <div class="step-actions"><button type="button" class="btn" id="next" ${value ? "" : "disabled"}>${state.index + 1 < RATING_ORDER.length ? "Next" : "Finish"}</button></div>`;
    response.querySelectorAll("input[name=trust]").forEach((el) => el.addEventListener("change", () => {
      state.ratings[county] = Number(el.value);
      document.getElementById("next").disabled = false;
    }));
    document.getElementById("next").addEventListener("click", () => {
      if (state.index + 1 < RATING_ORDER.length) state.index += 1; else state.step = "source";
      render();
    });
  } else if (state.step === "source") {
    progress.textContent = "One last question";
    task.textContent = "How much do you trust the organization that produced these numbers?";
    const options = SCALE.map((v) =>
      `<label><input type="radio" name="source" value="${v}" ${state.source === v ? "checked" : ""}>${v}</label>`).join("");
    response.innerHTML = `<div class="rating" role="radiogroup" aria-label="Trust in the organization that produced the numbers">
        <span class="end">Not at all</span>${options}<span class="end">Completely</span></div>
      <div class="step-actions"><button type="button" class="btn" id="next" ${state.source ? "" : "disabled"}>Finish</button></div>`;
    response.querySelectorAll("input[name=source]").forEach((el) => el.addEventListener("change", () => {
      state.source = Number(el.value);
      document.getElementById("next").disabled = false;
    }));
    document.getElementById("next").addEventListener("click", () => { state.step = "done"; render(); });
  } else {
    progress.textContent = "Done";
    task.textContent = "Thank you. In the study, the Berlin Numeracy Test would follow here.";
    const list = RATING_ORDER.map((c) => `<tr><td>${c}</td><td>${state.ratings[c]}</td></tr>`).join("");
    response.innerHTML = `<p class="choice-note">Chosen county: ${state.choice}. Trust in the organization: ${state.source}. Trust ratings recorded in this prototype (1 = not at all, 7 = completely):</p>
      <table class="data" style="max-width:320px"><thead><tr><th>County</th><th>Trust</th></tr></thead><tbody>${list}</tbody></table>`;
  }
}

function render() {
  renderChart();
  renderLegend();
  renderTask();
  document.querySelectorAll("[data-control]").forEach((group) => {
    const key = group.dataset.control;
    group.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === condition[key])));
  });
  document.getElementById("researcher").checked = condition.researcher;
  const n = DISCLOSURE_ORDER.indexOf(condition.disclosure) + 1 + (condition.label === "on" ? 3 : 0);
  document.getElementById("condition-note").textContent =
    `Showing condition ${n} of 6: ${DISCLOSURE_NAMES[condition.disclosure]}, cleaning label ${condition.label}.` +
    (condition.researcher ? " True rates are visible because the researcher view is on." : "");
}

document.querySelectorAll("[data-control]").forEach((group) => {
  group.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    condition[group.dataset.control] = b.dataset.value;
    render();
  });
});
document.getElementById("researcher").addEventListener("change", (e) => { condition.researcher = e.target.checked; render(); });
document.getElementById("restart").addEventListener("click", () => {
  Object.assign(state, { step: "choose", choice: null, index: 0, ratings: {}, source: null });
  render();
});

// Numbers in the method notes come from the pipeline output, so the text and the data agree.
const missed = rows.filter((d) => d.truth < d.lo || d.truth > d.hi);
const missedCleaned = missed.filter((d) => d.cleaned).length;
const fills = {
  n_schools: fmt.int(meta.n_schools), enrollment: fmt.int(meta.enrollment),
  p_unreported: d3.format(".2f")(meta.p_unreported), n_cleaned_counties: meta.n_cleaned_counties,
  n_counties: meta.n_counties, p_clean_county: fmt.pct0(meta.p_clean_county),
  p_cleaned: d3.format(".2f")(meta.p_cleaned), p_error: d3.format(".2f")(meta.p_error),
  prior_mean: fmt.pct1(meta.prior_mean), replicates: fmt.int(meta.replicates),
  coverage_not_cleaned: fmt.pct1(meta.coverage_not_cleaned), coverage_cleaned: fmt.pct1(meta.coverage_cleaned),
  n_stimulus: meta.n_stimulus, per_cell: meta.stimulus_per_cell, seed: meta.seed,
  stimulus_covered: meta.stimulus_covered,
  miss_note: missed.length === 0 ? "" : missedCleaned === missed.length
    ? `, and all ${missed.length} that miss belong to cleaned counties`
    : `, and ${missedCleaned} of the ${missed.length} that miss belong to cleaned counties`,
};
document.querySelectorAll("[data-fill]").forEach((el) => { el.textContent = fills[el.dataset.fill]; });

render();
