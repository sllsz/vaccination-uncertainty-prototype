"""Plot each county's true reliability from the coverage check: how often its interval contains
the true rate, and the expected absolute error of its estimate, against county size.

Optional. Needs matplotlib: pip install matplotlib
Run after `make coverage`: python scripts/plot_reliability.py
"""
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
cov = json.loads((ROOT / "results" / "coverage_check.json").read_text())
truth = pd.read_csv(ROOT / "data" / "processed" / "county_rates_2022_23.csv").set_index("county")
df = pd.DataFrame({
    "children": truth.enrollment,
    "coverage": pd.Series(cov["coverage_by_county"]),
    "error": pd.Series(cov["mean_abs_error_by_county"]) * 100,
})
df["cleaned"] = df.index.isin(cov["cleaned_counties"])

plt.rcParams.update({"font.size": 11, "axes.spines.top": False, "axes.spines.right": False})
fig, axes = plt.subplots(1, 2, figsize=(7.0, 3.0), constrained_layout=True)
styles = {False: dict(color="#23548a", marker="o", label="No cleaning"),
          True: dict(color="#b45309", marker="s", label="Automated cleaning")}
for ax, col, ylabel in [(axes[0], "coverage", "Intervals containing\nthe true rate"),
                        (axes[1], "error", "Expected absolute error\n(percentage points)")]:
    for flag, st in styles.items():
        d = df[df.cleaned == flag]
        ax.scatter(d.children, d[col], s=22, alpha=0.85, edgecolor="white", linewidth=0.4, **st)
    ax.set_xscale("log")
    ax.set_xlabel("Kindergartners (log scale)")
    ax.set_ylabel(ylabel)
axes[0].axhline(0.95, color="#555", lw=0.8, ls="--")
axes[0].text(df.children.max(), 0.965, "95%", ha="right", va="bottom", fontsize=10, color="#555")
axes[0].yaxis.set_major_formatter(matplotlib.ticker.PercentFormatter(1.0, decimals=0))
axes[0].legend(frameon=False, loc="center right", bbox_to_anchor=(1.02, 0.6), fontsize=10)
for name in ("Los Angeles", "Trinity", "Mono"):
    for ax, col in ((axes[0], "coverage"), (axes[1], "error")):
        ax.annotate(name, (df.children[name], df[col][name]), xytext=(4, 3), textcoords="offset points", fontsize=9.5)
out = ROOT / "results" / "fig_reliability.png"
fig.savefig(out, dpi=300)
print(f"wrote {out.relative_to(ROOT)}")
