# How Reliable Is Each County's Number?

Showing the reliability of county vaccination estimates, with a prototype experiment on how disclosure shapes trust.
Shuzhou (Shirley) Li, University of Michigan School of Information, December 2026.

**Website:** [sllsz.github.io/vaccination-uncertainty-prototype](https://sllsz.github.io/vaccination-uncertainty-prototype/)

Before a county vaccination rate reaches a dashboard, it passes through reporting, cleaning, and aggregation. Each step can make the number less reliable without making it look less reliable. This project has two parts, each on its own page:

1. **Explore the data** (`docs/index.html`). Real 2022-23 kindergarten MMR vaccination rates for California's 58 counties, shown with how much each rate can be trusted. It is designed for readers with some background in public health data, such as county officials.
2. **Experiment prototype** (`docs/experiment.html`). The stimulus for a planned online experiment with non-expert adults: three ways of disclosing reliability (none, text, or the same text plus a visual interval) crossed with a label for automated data cleaning. The numbers are simulated from the real county rates, so the reliability of every estimate is known.

## What the data show

- Statewide, 96.2% of the 540,864 kindergartners in reporting schools had two MMR doses. 14 of 58 counties fall below the 95% Healthy People 2030 target.
- Only 1,622 of the state's 8,106 schools (20%) published an exact count. 4,980 published only a range such as "95% or more," 1,388 had too few kindergartners to publish, and 116 did not report. Most of each county's published number therefore rests on ranges and imputation.
- Those imputed values matter. With every published range set to its lowest or its highest possible value, the statewide rate moves from 95.5% to 97.0%, the number of counties below the target from 21 to 13, and the number below the funnel from 15 to 9 (`make bounds`, `results/imputation_bounds.json`).
- County size changes what a rate means. Siskiyou County (93.4% of 542 kindergartners) and Yuba County (93.4% of 1,561) have almost the same rate, but only Yuba is below the target by more than chance can explain.

## Users, tasks, and views

The two pages serve different readers, so they use different views.

| Page | Reader | Task | View |
|---|---|---|---|
| Explore | Officials and analysts | Find a county | County map, with a detail card for the selected county |
| Explore | Officials and analysts | Compare a county with counties of similar size | Dot plot of the selected county and the 10 counties closest to it in size, plus a sortable table of all 58 |
| Explore | Officials and analysts | Tell real differences from chance | Funnel plot |
| Experiment | Non-expert adults | Pick the county most likely below target, then rate trust county by county | Dot plot of 12 counties: all rows active for the choice, then one highlighted row per trust rating |

## Design choices

- **Position for the main comparison.** Rates are compared on a ranked dot plot, because position on a common scale is the most accurately read visual channel (Cleveland and McGill 1984).
- **The map shows certainty as well as value.** Choropleth maps give large rural counties the most visual weight, and these often have the fewest children and the least reliable rates. The map uses a value-suppressing uncertainty palette (Correll, Moritz, and Heer 2018): where an estimate is less certain, value bins merge and fade toward gray.
- **One hue, no warning colors.** All rates use a single blue hue, darker for higher rates, which matches the dark-is-more bias readers bring to color scales (Schloss et al. 2019). A red-to-blue diverging scale would cast counties below the target as alarming and those above as safe, a judgment the display should leave to the reader. The 95% target appears as a bin edge and a reference line.
- **A truncated axis, marked and explained.** The dot plots start at 75%, which keeps every county visible and leaves room to see differences of a few points near the target. Truncation can still inflate perceived differences even when readers know about it, so the scale was chosen for the size of difference that matters here, a few points around 95% (Correll, Bertini, and Franconeri 2020). The axis is marked with a break and a note, and the experiment uses the same axis in every condition.
- **Compare like with like.** A ranked list of all 58 counties is too long to read without losing one's place, and it puts counties of a few dozen and more than 100,000 children side by side. The explore page instead compares the selected county with the 10 counties closest to it in number of kindergartners. Counties of similar size have intervals of similar width, so the comparison is fair. Public health reports use the same idea when they compare a county with peer counties (Kanarek, Bialek, and Stanley 2008). A sortable table keeps all 58 counties available.
- **A funnel plot only for informed readers.** Funnel plots show which units differ from a target by more than chance and avoid the false precision of league tables (Spiegelhalter 2005). They are hard for lay readers, so they appear on the explore page only, with a plain-language guide and two labeled examples.
- **The funnel and the intervals agree.** The funnel limits use the same 95% level as each county's range of likely values. With these limits, a county falls outside the funnel exactly when its range of likely values excludes 95%. This holds by construction: the Wilson interval contains the rates that a score test at the same level does not reject, and the funnel limits are that test drawn around 95%. A test checks it for all 58 counties.
- **Twelve counties, chosen by design.** Rating all 58 counties would take too long and invite misreading across long rows. The 12 stimulus counties cross the cleaning label (on or off) with county size (thirds), and each of the 6 groups contributes the county closest to the target and the one farthest from it, so reliability varies in known ways within every condition.
- **One county at a time for trust ratings.** The participant chooses with all 12 counties in view. Each trust rating then highlights one row and dims the others, so the reader cannot rate the wrong row, while the other counties stay visible as context.
- **Trust in the numbers and in their source.** Studies of uncertainty communication measure trust in the numbers and trust in their source separately (van der Bles et al. 2020), so after the 12 county ratings the participant also rates trust in the organization that produced the numbers.
- **One change per experimental condition.** Every condition uses the same axis and reserves space for the label and the text columns, so conditions differ only in the manipulated element. The interval is called a "range of likely values" so it is not confused with the 95% target line, and the cleaning label is a neutral gray outline.

## How the experiment's numbers are generated

1. **True rates.** Each county's true rate is its real 2022-23 MMR rate (see Data below).
2. **Reporting.** Each school's vaccinated count is drawn from a binomial distribution with its enrollment and its county's true rate, so small counties carry more sampling error.
3. **Missing reports.** Each school fails to report with probability 0.10.
4. **Automated cleaning.** 12 of the 58 counties have nonstandard records. In those counties each child's record goes through cleaning with probability 0.30, and a cleaned record gets the wrong status with probability 0.05. These counties carry the label.
5. **Estimation.** A beta-binomial empirical Bayes model for small areas. A beta prior is fit to all counties by maximum marginal likelihood. Each county's estimate is its posterior mean with a 95% credible interval, so small counties are pulled toward the typical county rate (the prior mean, 94.9%) and get wider intervals.
6. **Stimulus counties.** All 58 counties are simulated and estimated, and a participant sees 12 of them, chosen as described under Design choices: Amador, Glenn, Kern, Kings, Lassen, Los Angeles, Merced, Nevada, Orange, San Diego, Shasta, and Sutter. Of their 12 intervals, 8 contain the true rate, and the 4 that miss all belong to cleaned counties.

All parameters are in [`pipeline/config.py`](pipeline/config.py). The error rates are illustrative values chosen so that each source of error is visible, not estimates of real error rates.

**Check of the estimates** (`make coverage`, 1,000 repeated simulations). The share of 95% intervals that contain the true rate is 94.8% in counties without cleaning and 32.8% in counties with cleaning. The check also records each county's expected absolute error, its true reliability: 0.07 to 1.4 points without cleaning, falling as counties grow, and 1.3 to 1.7 points with cleaning at every size. Running the same replicates with no cleaning anywhere gives each county's sampling error (0.04 to 1.78 points), the part the interval and the text can reveal. The rest of a cleaned county's error, from about -0.2 to 1.4 points, is the error added by cleaning. `python scripts/plot_reliability.py` draws both measures by county (`results/fig_reliability.png`, needs matplotlib). The intervals capture sampling error and missing reports, but not cleaning errors. In Los Angeles, for example, the displayed estimate is 95.3% with a narrow interval while the true rate is 96.7%. A reader who trusted the interval alone would be most confident where confidence is least deserved, which is why the design crosses interval disclosure with a separate processing label.

## Data flow

| Step | Code | Output |
|---|---|---|
| Download | `scripts/download_data.sh` | Raw CDPH CSV in `data/raw/` (not tracked) |
| Clean and impute, one row per school | `pipeline/prepare_data.py` | `data/processed/schools_2022_23.csv` |
| Aggregate to counties | `pipeline/build_truth.py` | `data/processed/county_rates_2022_23.csv` |
| Explore page data | `pipeline/export_explore_data.py` | `docs/data/explore.js` |
| Coverage check, with and without cleaning | `pipeline/check_coverage.py` (uses `simulate.py`, `model.py`) | `results/coverage_check.json` |
| Imputation bounds | `pipeline/imputation_bounds.py` | `results/imputation_bounds.json` |
| Experiment page data | `pipeline/export_experiment_data.py` (uses `simulate.py`, `model.py`) | `data/processed/simulated_county_estimates.csv`, `docs/data/experiment.js` |
| County boundaries | `scripts/build_ca_counties.mjs` | `docs/data/ca_counties.js` |

## Repository structure

```
pipeline/      data preparation, aggregation, simulation, model, coverage check, page data
tests/         tests of the data, the model, and the simulation
scripts/       data download, county boundaries, screenshots, reliability plot
data/          raw (not tracked) and processed data
results/       coverage check and screenshots of every view and condition
docs/          the website, served by GitHub Pages
  index.html          explore page
  experiment.html     experiment prototype
  css/, js/           styles, shared chart code (common.js), one script per page
  data/               page data written by the pipeline, and county boundaries
  vendor/             D3 v7 and its license
```

## How to run

Requires Python 3.10 or later.

```
pip install -r requirements.txt
make data      # download the raw CDPH file into data/raw/
make all       # prepare, aggregate, explore data, coverage check, experiment data, imputation bounds
make test      # tests
```

To view the site, open `docs/index.html` in a browser. No server or build step is needed. The experiment page reads the condition from the URL, for example `docs/experiment.html?disclosure=text&label=on&researcher=1`. Adding `&step=rate` opens the trust-rating step.

To refresh the screenshots: `pip install playwright && playwright install chromium`, then `python scripts/take_screenshots.py`. To rebuild the county boundaries, install the npm packages `us-atlas@3` and `topojson-client@3` and run `node scripts/build_ca_counties.mjs <counties-10m.json> <topojson-client.js>`.

## Data

California Department of Public Health, [School Immunizations in Kindergarten by Academic Year](https://data.chhs.ca.gov/dataset/school-immunizations-in-kindergarten-by-academic-year), file "2019-2020 to 2022-23 Kindergarten Immunizations." Only the 2022-23 school year is used. The raw file is not stored in this repository, and `make data` downloads it.

To protect students, the state publishes exact counts for only some schools. A value published as "at least X%" is set to the midpoint of X and 100, a value published as "at most X%" to the midpoint of 0 and X, and a school with fewer than 20 kindergartners (not published) takes its county's average. Alpine County, where no school is published, takes the state average. The explore page's intervals reflect the number of children only, not this imputation.

Target: Healthy People 2030 objective IID-04, 95% coverage with two doses of MMR vaccine among kindergartners. County boundaries: US Census Bureau, via the us-atlas package.

## Limitations

- The rates follow the state's definition, which counts all kindergartners. Students in independent study are reported in a separate category, so counties with large independent-study programs, such as Sutter and El Dorado, have low rates.
- In the simulation, every school in a county shares the county's true rate, and missing reports are random. Real non-reporting may be related to vaccination rates. The 116 schools that really did not report have no enrollment in the data and are left out of the simulation.
- Interval coverage varies by county. Mono County (true rate 99.5%, 162 kindergartners) is pulled toward the typical county more than it should be, and its interval contains the truth in about 78% of simulations.
- The cleaning label is not a perfect signal. In counties with lower true rates, wrong records in both directions partly cancel, so some labeled counties, such as Glenn and Trinity, keep near-nominal coverage.
- The funnel uses 95% limits to match the intervals. With 58 counties, two or three could fall outside the funnel by chance alone, and the limits are not adjusted for overdispersion between counties (Spiegelhalter 2005).
- Every cleaned county uses the same cleaning rates, so the error added by cleaning depends only on a county's size and rate. Among the 6 labeled stimulus counties it ranges from about -0.2 to 1.4 points. Varying the share of cleaned records across counties would give the test of whether a label lowers trust selectively a wider and more balanced range.
- Four of the 12 stimulus counties have a posterior probability of 1.00 of being below the target, so the step-1 choice cannot yet separate the conditions. It needs a diagnostic pair: a small county with a lower estimate whose interval crosses 95%, beside a large county slightly below the target with a narrow interval.
- The experiment page shows the stimulus and the task flow only. The rating order is fixed in the prototype and would be randomized for each participant in the study. Recruitment, the numeracy measure, and the analysis are future work. A later study could also compare a single interval with layered intervals.

## References

- Cleveland, W. S., and McGill, R. (1984). Graphical Perception: Theory, Experimentation, and Application to the Development of Graphical Methods. *Journal of the American Statistical Association*, 79(387), 531 to 554.
- Correll, M., Moritz, D., and Heer, J. (2018). Value-Suppressing Uncertainty Palettes. *Proceedings of CHI 2018*.
- Correll, M., Bertini, E., and Franconeri, S. (2020). Truncating the Y-Axis: Threat or Menace? *Proceedings of CHI 2020*.
- Kanarek, N., Bialek, R., and Stanley, J. (2008). Use of Peer Groupings to Assess County Public Health Status. *Preventing Chronic Disease*, 5(3).
- Schloss, K. B., Gramazio, C. C., Silverman, A. T., Parker, M. L., and Wang, A. S. (2019). Mapping Color to Meaning in Colormap Data Visualizations. *IEEE Transactions on Visualization and Computer Graphics*, 25(1), 810 to 819.
- Spiegelhalter, D. J. (2005). Funnel Plots for Comparing Institutional Performance. *Statistics in Medicine*, 24(8), 1185 to 1202.
- van der Bles, A. M., van der Linden, S., Freeman, A. L. J., and Spiegelhalter, D. J. (2020). The Effects of Communicating Uncertainty on Public Trust in Facts and Numbers. *Proceedings of the National Academy of Sciences*, 117(14), 7672 to 7683.
