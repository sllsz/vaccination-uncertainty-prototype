"""Data preparation: from the raw CDPH file to one clean row per school.

Steps:
  1. Read the raw file (cp1252 encoded).
  2. Keep the 2022-23 school year and the two-dose MMR measure.
  3. Record, for every school, whether it reported and how its value was published.
  4. Impute values the state suppresses to protect students:
       - exact count published: rate = count / enrollment
       - "greater than or equal to X percent": midpoint of X and 100
       - "less than or equal to X percent": midpoint of 0 and X
       - fewer than 20 enrollees (no value published): the county's enrollment-weighted mean
         over schools with a value, or the state mean if the county has no such school
         (this happens only in Alpine County)

Output: data/processed/schools_2022_23.csv, including schools that did not report
(reported = False, no enrollment or rate).

Run: python -m pipeline.prepare_data
"""
import numpy as np
import pandas as pd

from pipeline import config


def load_measure(path=config.RAW_CSV):
    d = pd.read_csv(path, dtype=str, encoding=config.RAW_ENCODING)
    y = d[(d.SCHOOL_YEAR == config.SCHOOL_YEAR) & (d.CATEGORY == config.MEASURE)].copy()
    y["enrollment"] = pd.to_numeric(y.ENROLLMENT, errors="coerce")
    y["count"] = pd.to_numeric(y.COUNT, errors="coerce")
    return y


def clean_schools(y, range_mode="mid"):
    """One row per school. range_mode sets how a published range is turned into a rate:
    "mid" (used everywhere on the site) takes the midpoint, while "low" and "high" take the
    lowest and highest values the range allows, for the sensitivity check in imputation_bounds.py.
    """
    desc = y.ANNOTATION_PERCENT_DESC.fillna("")
    bound = desc.str.extract(r"(\d+) percent")[0].astype(float) / 100
    high = desc.str.contains("greater than or equal to")
    low = desc.str.contains("less than or equal to")
    reported = y.REPORTED == "Y"
    exact = reported & y["count"].notna() & (y.enrollment > 0)

    rate = pd.Series(np.nan, index=y.index)
    rate[exact] = y["count"][exact] / y.enrollment[exact]
    hi_lo, hi_hi = bound[high & ~exact], pd.Series(1.0, index=bound[high & ~exact].index)
    lo_lo, lo_hi = pd.Series(0.0, index=bound[low & ~exact].index), bound[low & ~exact]
    pick = {"mid": lambda a, b: (a + b) / 2, "low": lambda a, b: a, "high": lambda a, b: b}[range_mode]
    rate[high & ~exact] = pick(hi_lo, hi_hi)
    rate[low & ~exact] = pick(lo_lo, lo_hi)
    published = np.select([~reported, exact, high | low], ["did_not_report", "exact", "range_only"], "suppressed_small")

    schools = pd.DataFrame({
        "school_code": y.SCHOOL_CODE, "county": y.COUNTY, "school_name": y.SCHOOL_NAME,
        "reported": reported, "enrollment": y.enrollment, "rate": rate, "published": published,
    }).reset_index(drop=True)

    known = schools[schools.reported & schools.rate.notna()]
    kg = known.assign(w=known.rate * known.enrollment).groupby("county")
    county_mean = kg.w.sum() / kg.enrollment.sum()
    state_mean = (known.rate * known.enrollment).sum() / known.enrollment.sum()
    fill = schools.reported & schools.rate.isna()
    schools.loc[fill, "rate"] = schools.loc[fill, "county"].map(county_mean).fillna(state_mean)
    return schools


def main():
    schools = clean_schools(load_measure())
    config.PROCESSED.mkdir(parents=True, exist_ok=True)
    schools.to_csv(config.SCHOOLS_CSV, index=False)
    print(f"{len(schools):,} schools in {schools.county.nunique()} counties")
    print("how each school's value was published:", schools.published.value_counts().to_dict())
    print(f"wrote {config.SCHOOLS_CSV.relative_to(config.ROOT)}")


if __name__ == "__main__":
    main()
