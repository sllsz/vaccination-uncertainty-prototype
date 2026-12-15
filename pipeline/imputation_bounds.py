"""How much do the headline numbers depend on the imputation of published ranges?

Most schools publish a range such as "95 percent or more" rather than a count. The site sets each
range to its midpoint. This check recomputes the statewide rate, the number of counties below the
target, and the number below the funnel with every range set to its lowest and to its highest
possible value. Schools too small to publish still take their county's average.

Run: python -m pipeline.imputation_bounds
"""
import json

import numpy as np

from pipeline import config
from pipeline.export_explore_data import funnel_position
from pipeline.prepare_data import clean_schools, load_measure


def summarize(schools):
    rep = schools[schools.reported.astype(bool)]
    g = rep.assign(w=rep.rate * rep.enrollment).groupby("county")
    rate = g.w.sum() / g.enrollment.sum()
    n = g.enrollment.sum()
    return {
        "state_rate": float((rep.rate * rep.enrollment).sum() / rep.enrollment.sum()),
        "counties_below_target": int((rate < config.TARGET).sum()),
        "counties_below_funnel": int((funnel_position(rate, n) == "below").sum()),
    }


def main():
    y = load_measure()
    result = {mode: summarize(clean_schools(y, mode)) for mode in ("low", "mid", "high")}
    rep = clean_schools(y, "mid")
    rep = rep[rep.reported.astype(bool)]
    result["share_of_children_in_range_only_schools"] = float(
        rep.enrollment[rep.published == "range_only"].sum() / rep.enrollment.sum())
    config.RESULTS.mkdir(parents=True, exist_ok=True)
    out = config.RESULTS / "imputation_bounds.json"
    out.write_text(json.dumps(result, indent=1))
    for mode in ("low", "mid", "high"):
        r = result[mode]
        print(f"{mode:>4}: state {r['state_rate']:.2%}, below target {r['counties_below_target']}, below funnel {r['counties_below_funnel']}")
    print(f"wrote {out.relative_to(config.ROOT)}")


if __name__ == "__main__":
    main()
