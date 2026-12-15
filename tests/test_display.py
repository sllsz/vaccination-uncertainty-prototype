"""Tests for the choices behind what the two pages show: peer counties and stimulus counties."""
import numpy as np
import pandas as pd

from pipeline.export_experiment_data import choose_stimulus_counties, size_thirds
from pipeline.export_explore_data import nearest_peers


def test_peers_are_the_closest_counties_in_size_on_a_log_scale():
    peers = nearest_peers(["A", "B", "C", "D", "E"], [10, 20, 40, 1000, 2000], k=2)
    assert peers["A"] == ["B", "C"]
    assert peers["D"] == ["E", "C"]
    assert all(name not in p and len(p) == 2 for name, p in peers.items())


def _fake_estimates(rng, n=36):
    counties = [f"C{i:02d}" for i in range(n)]
    enrollment = pd.Series(rng.integers(50, 50000, size=n), index=counties)
    est = pd.DataFrame({
        "county": counties,
        "truth": rng.uniform(0.80, 0.99, size=n),
        "cleaned": [i % 3 == 0 for i in range(n)],
        "children": enrollment.to_numpy(),
    })
    est["size"] = size_thirds(enrollment).to_numpy()
    return est


def test_stimulus_covers_every_cell_with_a_near_and_a_far_county():
    est = _fake_estimates(np.random.default_rng(3))
    picks = choose_stimulus_counties(est, per_cell=2, target=0.95)
    assert len(picks) == len(set(picks)) == 12
    chosen = est[est.county.isin(picks)]
    assert chosen.groupby(["cleaned", "size"]).size().eq(2).all()
    for (cleaned, size), cell in est.groupby(["cleaned", "size"]):
        distance = (cell.truth - 0.95).abs()
        expected = {cell.county[distance.idxmin()], cell.county[distance.idxmax()]}
        assert expected <= set(picks)


def test_stimulus_skips_counties_with_no_reports():
    est = _fake_estimates(np.random.default_rng(4))
    cell = est[(~est.cleaned) & (est["size"] == "large")]
    farthest = cell.county[(cell.truth - 0.95).abs().idxmax()]
    est.loc[est.county == farthest, "children"] = 0
    assert farthest not in choose_stimulus_counties(est, per_cell=2, target=0.95)


def test_funnel_and_intervals_agree_for_every_county():
    """The page promises that the funnel and each county's 95% range never contradict each other."""
    import pytest
    from pipeline import config
    from pipeline.export_explore_data import funnel_position, wilson
    if not config.COUNTIES_CSV.exists():
        pytest.skip("run make prepare truth first")
    c = pd.read_csv(config.COUNTIES_CSV)
    lo, hi = wilson(c.true_rate, c.enrollment)
    by_interval = np.where(hi < config.TARGET, "below", np.where(lo > config.TARGET, "above", "within"))
    assert (funnel_position(c.true_rate, c.enrollment) == by_interval).all()


def test_range_midpoint_lies_between_its_bounds():
    """The site's midpoint imputation sits between the lowest and highest values a range allows."""
    import pytest
    from pipeline import config
    from pipeline.prepare_data import clean_schools, load_measure
    if not config.RAW_CSV.exists():
        pytest.skip("run make data first")
    y = load_measure()
    low, mid, high = (clean_schools(y, m) for m in ("low", "mid", "high"))
    ranged = (mid.published == "range_only").to_numpy()
    assert np.allclose(mid.rate[ranged], (low.rate[ranged] + high.rate[ranged]) / 2)
    assert (low.rate[ranged] <= mid.rate[ranged]).all() and (mid.rate[ranged] <= high.rate[ranged]).all()
