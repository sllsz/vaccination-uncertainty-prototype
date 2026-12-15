"""Tests for the estimation model and the simulation.

The coverage test is the key one: with no cleaning errors, the model's 95% intervals should
contain the true rate about 95% of the time.
"""
import numpy as np
import pandas as pd
import pytest

from pipeline import config
from pipeline.model import fit_beta_binomial, posterior_summary
from pipeline.simulate import simulate_counts, estimate


def test_fit_recovers_prior_mean():
    rng = np.random.default_rng(1)
    a_true, b_true = 40.0, 2.0
    n = rng.integers(20, 5000, size=400)
    p = rng.beta(a_true, b_true, size=400)
    x = rng.binomial(n, p)
    a, b = fit_beta_binomial(x, n)
    assert abs(a / (a + b) - a_true / (a_true + b_true)) < 0.005


def test_small_counties_get_wider_intervals_and_more_shrinkage():
    a, b = 40.0, 2.0
    post = posterior_summary([9, 900], [10, 1000], a, b)
    width = post["hi"] - post["lo"]
    assert width[0] > width[1]
    prior_mean = a / (a + b)
    assert abs(post["est"][0] - prior_mean) < abs(0.9 - prior_mean)


def _toy_state(rng, n_counties=40):
    counties = [f"C{i}" for i in range(n_counties)]
    truth = pd.Series(rng.beta(40, 2, size=n_counties), index=counties)
    rows = []
    for c in counties:
        for _ in range(rng.integers(2, 30)):
            rows.append({"county": c, "enrollment": int(rng.integers(20, 400))})
    return pd.DataFrame(rows), truth


def test_coverage_is_near_nominal_without_cleaning():
    rng = np.random.default_rng(2)
    schools, truth = _toy_state(rng)
    inside = []
    for _ in range(200):
        counts = simulate_counts(rng, schools, truth, cleaned_counties=[]).reindex(truth.index)
        est, _ = estimate(counts)
        inside.append(((est.lo <= truth) & (truth <= est.hi)).mean())
    assert 0.92 <= np.mean(inside) <= 0.98


def test_cleaning_errors_lower_coverage():
    rng = np.random.default_rng(3)
    schools, truth = _toy_state(rng)
    cleaned = list(truth.index[:10])
    inside_cleaned = []
    for _ in range(100):
        counts = simulate_counts(rng, schools, truth, cleaned_counties=cleaned).reindex(truth.index)
        est, _ = estimate(counts)
        ok = (est.lo <= truth) & (truth <= est.hi)
        inside_cleaned.append(ok[cleaned].mean())
    assert np.mean(inside_cleaned) < 0.9


@pytest.mark.skipif(not config.COUNTIES_CSV.exists(), reason="run `make all` first")
def test_county_totals_match_published_state_total():
    counties = pd.read_csv(config.COUNTIES_CSV)
    assert len(counties) == 58
    # CDPH's 2022-23 kindergarten report gives 540,864 kindergarten students.
    assert counties.enrollment.sum() == 540864


@pytest.mark.skipif(not config.SCHOOLS_CSV.exists(), reason="run `make all` first")
def test_every_reporting_school_has_a_rate():
    schools = pd.read_csv(config.SCHOOLS_CSV)
    rep = schools[schools.reported.astype(bool)]
    assert rep.rate.between(0, 1).all()
    assert (schools.published == "did_not_report").sum() == 116


def test_county_with_no_reports_keeps_the_prior():
    rng = np.random.default_rng(4)
    schools, truth = _toy_state(rng)
    counts = simulate_counts(rng, schools, truth, cleaned_counties=[], p_unreported=0).reindex(truth.index)
    counts.loc["C0", ["children", "vaccinated"]] = 0
    est, (a, b) = estimate(counts)
    assert abs(est.loc["C0", "est"] - a / (a + b)) < 1e-9
    assert est.loc["C0", "hi"] - est.loc["C0", "lo"] > 0.05


def test_wilson_interval_contains_rate_and_narrows_with_n():
    from pipeline.export_explore_data import wilson
    lo, hi = wilson([0.9, 0.9], [20, 20000])
    assert (lo < 0.9).all() and (hi > 0.9).all()
    assert (hi[0] - lo[0]) > (hi[1] - lo[1])
