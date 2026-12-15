#!/usr/bin/env bash
# Download the CDPH kindergarten immunization file (2019-20 to 2022-23) into data/raw/.
# Source page: https://data.chhs.ca.gov/dataset/school-immunizations-in-kindergarten-by-academic-year
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p data/raw
URL="https://data.chhs.ca.gov/dataset/bc38e725-9180-49e7-97e5-e16cb413a40c/resource/a269c0af-3fa7-4b27-8f5b-0bb0dcedfdd2/download/kindergarten_immunizations_academic_year_2019-20-to-2022-23.csv"
curl -L --fail -o data/raw/kindergarten_immunizations_academic_year_2019-20-to-2022-23.csv "$URL"
echo "Saved to data/raw/"
