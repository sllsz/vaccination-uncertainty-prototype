"""Beta-binomial empirical Bayes model for county rates.

Each county c has x_c vaccinated children out of n_c reported children. Rates share a
Beta(a, b) prior, fit to all counties by maximum marginal likelihood. A county's posterior
is Beta(a + x_c, b + n_c - x_c). Its estimate is the posterior mean and its interval is the
equal-tailed credible interval. Small counties are pulled toward the prior mean and get
wider intervals.
"""
import numpy as np
from scipy import optimize, special, stats


def fit_beta_binomial(x, n):
    """Maximum marginal likelihood estimate of (a, b)."""
    x, n = np.asarray(x, float), np.asarray(n, float)

    def neg_log_lik(log_ab):
        a, b = np.exp(log_ab)
        return -np.sum(special.betaln(x + a, n - x + b) - special.betaln(a, b))

    m = x.sum() / n.sum()
    start = np.log([m * 50, (1 - m) * 50])
    res = optimize.minimize(neg_log_lik, start, method="Nelder-Mead",
                            options={"xatol": 1e-8, "fatol": 1e-8, "maxiter": 5000})
    return tuple(np.exp(res.x))


def posterior_summary(x, n, a, b, level=0.95, target=None):
    """Posterior mean, interval bounds, and (optionally) P(rate < target) for each county."""
    x, n = np.asarray(x, float), np.asarray(n, float)
    pa, pb = a + x, b + n - x
    tail = (1 - level) / 2
    out = {
        "est": pa / (pa + pb),
        "lo": stats.beta.ppf(tail, pa, pb),
        "hi": stats.beta.ppf(1 - tail, pa, pb),
    }
    if target is not None:
        out["p_below_target"] = stats.beta.cdf(target, pa, pb)
    return out
