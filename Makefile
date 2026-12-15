PY ?= python3

.PHONY: all data prepare truth explore coverage experiment bounds test clean

# Rebuild everything both pages show, starting from the raw CDPH file.
all: prepare truth explore coverage experiment bounds

data:
	bash scripts/download_data.sh

prepare:
	$(PY) -m pipeline.prepare_data

truth:
	$(PY) -m pipeline.build_truth

explore:
	$(PY) -m pipeline.export_explore_data

coverage:
	$(PY) -m pipeline.check_coverage

experiment:
	$(PY) -m pipeline.export_experiment_data

bounds:
	$(PY) -m pipeline.imputation_bounds

test:
	$(PY) -m pytest -q

clean:
	rm -f data/processed/*.csv results/coverage_check.json results/imputation_bounds.json docs/data/explore.js docs/data/experiment.js
