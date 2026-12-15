"""Check how often the intervals contain the true rate, over many repeated simulations.

Also records each county's expected absolute error, the measure of true reliability used to
score trust. The cleaned counties are held fixed (the same ones shown on the site). Reporting, missing
reports, and cleaning errors are redrawn in every replicate. Intervals should contain the
truth about 95% of the time in counties without cleaning, and less often in counties with
cleaning, because the model does not know about cleaning errors.

Run: python -m pipeline.check_coverage
"""
import json

import numpy as np
import pandas as pd

from pipeline import config
from pipeline.simulate import choose_cleaned_counties, reporting_schools, run_once


def main(n_replicates=config.N_REPLICATES):
    schools = reporting_schools(pd.read_csv(config.SCHOOLS_CSV))
    truth = pd.read_csv(config.COUNTIES_CSV)
    cleaned = choose_cleaned_counties(np.random.default_rng(config.SEED), truth.county)
    is_cleaned = truth.county.isin(cleaned).to_numpy()
    t = truth.true_rate.to_numpy()

    rng = np.random.default_rng(config.SEED + 1)
    inside = np.zeros((n_replicates, len(truth)), dtype=bool)
    abs_error = np.zeros((n_replicates, len(truth)))
    for i in range(n_replicates):
        est, _ = run_once(rng, schools, truth, cleaned)
        inside[i] = (est.lo.to_numpy() <= t) & (t <= est.hi.to_numpy())
        abs_error[i] = np.abs(est.est.to_numpy() - t)

    # The same replicates without any cleaning give each county's error from sampling and missing
    # reports alone. The difference from the total is the error that cleaning added.
    rng_clean_free = np.random.default_rng(config.SEED + 2)
    abs_error_no_cleaning = np.zeros((n_replicates, len(truth)))
    for i in range(n_replicates):
        est, _ = run_once(rng_clean_free, schools, truth, [])
        abs_error_no_cleaning[i] = np.abs(est.est.to_numpy() - t)

    result = {
        "seed": config.SEED + 1, "replicates": n_replicates, "interval": config.INTERVAL,
        "cleaned_counties": cleaned,
        "coverage_all": float(inside.mean()),
        "coverage_not_cleaned": float(inside[:, ~is_cleaned].mean()),
        "coverage_cleaned": float(inside[:, is_cleaned].mean()),
        "coverage_by_county": dict(zip(truth.county, inside.mean(axis=0).round(3).tolist())),
        # Expected absolute error of each county's estimate, in proportion units. This is the
        # county's true reliability, the quantity a perfectly calibrated reader's trust would track.
        "mean_abs_error_by_county": dict(zip(truth.county, abs_error.mean(axis=0).round(5).tolist())),
        "mean_abs_error_no_cleaning_by_county": dict(zip(truth.county, abs_error_no_cleaning.mean(axis=0).round(5).tolist())),
    }
    config.RESULTS.mkdir(parents=True, exist_ok=True)
    config.COVERAGE_JSON.write_text(json.dumps(result, indent=1))
    print(f"coverage without cleaning: {result['coverage_not_cleaned']:.3f}")
    print(f"coverage with cleaning:    {result['coverage_cleaned']:.3f}")
    print(f"wrote {config.COVERAGE_JSON.relative_to(config.ROOT)}")


if __name__ == "__main__":
    main()
