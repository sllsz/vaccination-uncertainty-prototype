"""Aggregate the cleaned school rows to one row per county.

For each county: the enrollment-weighted MMR2 rate over reporting schools, the number of
kindergartners, and how many schools reported an exact count, reported only a range, were too
small to publish, or did not report. The rate is used two ways: as the real value shown on the
explore page, and as the true rate that seeds the simulation on the experiment page.

Run: python -m pipeline.build_truth
"""
import pandas as pd

from pipeline import config


def county_rates(schools):
    rep = schools[schools.reported]
    g = rep.assign(w=rep.rate * rep.enrollment).groupby("county")
    out = pd.DataFrame({
        "true_rate": g.w.sum() / g.enrollment.sum(),
        "enrollment": g.enrollment.sum().astype(int),
        "n_schools": g.size(),
    })
    counts = schools.pivot_table(index="county", columns="published", values="school_code",
                                 aggfunc="count", fill_value=0)
    for col in ("exact", "range_only", "suppressed_small", "did_not_report"):
        out[f"schools_{col}"] = counts.get(col, 0).reindex(out.index).fillna(0).astype(int)
    return out.reset_index()


def main():
    schools = pd.read_csv(config.SCHOOLS_CSV)
    counties = county_rates(schools)
    counties.to_csv(config.COUNTIES_CSV, index=False)
    print(f"{len(counties)} counties, {counties.enrollment.sum():,} kindergartners in reporting schools")
    print(f"counties below the {config.TARGET:.0%} target: {(counties.true_rate < config.TARGET).sum()}")
    print(f"wrote {config.COUNTIES_CSV.relative_to(config.ROOT)}")


if __name__ == "__main__":
    main()
