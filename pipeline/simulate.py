"""Simulate reporting, missing reports, and automated cleaning, then estimate each county.

For each school:
  1. vaccinated ~ Binomial(enrollment, county true rate)
  2. the school fails to report with probability P_UNREPORTED
  3. in counties with nonstandard records, each child's record goes through cleaning with
     probability P_CLEANED, and a cleaned record has its status flipped with probability P_ERROR
Counties are then estimated with the beta-binomial model in model.py.
"""
import numpy as np
import pandas as pd

from pipeline import config
from pipeline.model import fit_beta_binomial, posterior_summary


def choose_cleaned_counties(rng, counties):
    k = int(round(config.P_CLEAN_COUNTY * len(counties)))
    return sorted(rng.choice(np.asarray(counties), size=k, replace=False))


def simulate_counts(rng, schools, true_rate, cleaned_counties,
                    p_unreported=config.P_UNREPORTED, p_cleaned=config.P_CLEANED, p_error=config.P_ERROR):
    """One simulated reporting cycle, aggregated to counties."""
    n = schools.enrollment.to_numpy().astype(int)
    p = schools.county.map(true_rate).to_numpy()
    vaccinated = rng.binomial(n, p)
    reported = rng.random(len(n)) >= p_unreported

    cleaned = schools.county.isin(cleaned_counties).to_numpy()
    vacc_cleaned = rng.binomial(vaccinated, p_cleaned * cleaned)
    unvacc_cleaned = rng.binomial(n - vaccinated, p_cleaned * cleaned)
    observed = vaccinated - rng.binomial(vacc_cleaned, p_error) + rng.binomial(unvacc_cleaned, p_error)

    df = pd.DataFrame({"county": schools.county, "n": n * reported,
                       "x": observed * reported, "reported": reported})
    return df.groupby("county").agg(
        children=("n", "sum"), vaccinated=("x", "sum"),
        schools=("reported", "size"), unreported=("reported", lambda r: int((~r).sum())))


def estimate(counts):
    a, b = fit_beta_binomial(counts.vaccinated, counts.children)
    post = posterior_summary(counts.vaccinated, counts.children, a, b,
                             level=config.INTERVAL, target=config.TARGET)
    out = counts.copy()
    for k, v in post.items():
        out[k] = v
    return out, (a, b)


def reporting_schools(schools):
    """The simulation frame: schools that reported in 2022-23 (their enrollment is known)."""
    return schools[schools.reported.astype(bool)].reset_index(drop=True)


def run_once(rng, schools, truth, cleaned_counties):
    """One simulated cycle. A county whose schools all fail to report keeps the prior as its estimate."""
    true_rate = truth.set_index("county").true_rate
    counts = simulate_counts(rng, schools, true_rate, cleaned_counties).reindex(truth.county)
    return estimate(counts)
