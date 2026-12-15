"""Paths and parameters for the whole pipeline.

Every number that shapes the analysis or the simulation lives here, so a reader can see the
design in one place. The simulation's error rates are illustrative. They were chosen so that
each source of error is visible in the display, not estimated from real reporting or cleaning data.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# Raw data
RAW_CSV = ROOT / "data" / "raw" / "kindergarten_immunizations_academic_year_2019-20-to-2022-23.csv"
RAW_ENCODING = "cp1252"  # the CDPH file is not UTF-8
SCHOOL_YEAR = "2022-2023"
MEASURE = "MMR2"  # two doses of measles, mumps, and rubella vaccine

# Processed data
PROCESSED = ROOT / "data" / "processed"
SCHOOLS_CSV = PROCESSED / "schools_2022_23.csv"          # one row per school, from prepare_data.py
COUNTIES_CSV = PROCESSED / "county_rates_2022_23.csv"    # one row per county, from build_truth.py
ESTIMATES_CSV = PROCESSED / "simulated_county_estimates.csv"

# Results and site data
RESULTS = ROOT / "results"
COVERAGE_JSON = RESULTS / "coverage_check.json"
EXPLORE_JS = ROOT / "docs" / "data" / "explore.js"
EXPERIMENT_JS = ROOT / "docs" / "data" / "experiment.js"

# Display (both pages)
TARGET = 0.95          # Healthy People 2030 IID-04 target for two-dose MMR in kindergarten
INTERVAL = 0.95        # level of every interval shown
# Uncertainty tiers for the map, by interval width in percentage points: below 2 is "more
# certain", 2 to 5 is "less certain", above 5 is "uncertain". The tiers describe how precise a
# rate is, not whether it differs from the target: a wide interval can still lie below 95%.
TIER_BREAKS = (2.0, 5.0)

# Funnel plot (explore page): control limits around the target for a county of a given size.
# The limits are set at the same 95% level as each county's Wilson interval. Because the Wilson
# interval inverts the same score test, a county is outside the funnel exactly when its interval
# excludes the target.
FUNNEL_Z = 1.96

# Peer comparison (explore page): each county is compared with the counties closest to it in
# number of kindergartners, because counties of similar size have intervals of similar width.
N_PEERS = 10

# Simulation (experiment page)
SEED = 20261213
P_UNREPORTED = 0.10    # chance that a school does not report
P_CLEAN_COUNTY = 0.20  # share of counties with nonstandard records
P_CLEANED = 0.30       # in those counties, chance that a child's record goes through cleaning
P_ERROR = 0.05         # chance that a cleaned record ends up with the wrong status
N_REPLICATES = 1000    # repeated simulations for the coverage check

# Experiment stimulus: the counties a participant sees. Counties are crossed by cleaning label
# (on or off) and size (thirds of the 58 counties by real kindergarten enrollment), and each of
# the 6 cells contributes the county closest to the target and the county farthest from it.
STIMULUS_PER_CELL = 2
