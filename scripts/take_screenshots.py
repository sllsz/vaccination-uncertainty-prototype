"""Save screenshots of the explore page and of each experiment condition.

Optional. Needs Playwright: pip install playwright && playwright install chromium
Run: python scripts/take_screenshots.py
"""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "results" / "screenshots"
EXPLORE = (ROOT / "docs" / "index.html").as_uri()
EXPERIMENT = (ROOT / "docs" / "experiment.html").as_uri()

CONDITIONS = [
    ("condition_1_none_label-off", "disclosure=none&label=off"),
    ("condition_2_text_label-off", "disclosure=text&label=off"),
    ("condition_3_interval_label-off", "disclosure=interval&label=off"),
    ("condition_4_none_label-on", "disclosure=none&label=on"),
    ("condition_5_text_label-on", "disclosure=text&label=on"),
    ("condition_6_interval_label-on", "disclosure=interval&label=on"),
    ("researcher_view", "disclosure=interval&label=on&researcher=1"),
    ("rating_step_text_label-on", "disclosure=text&label=on&step=rate"),
]


def main(launch_args=None):
    OUT.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(**(launch_args or {}))
        page = browser.new_page(viewport={"width": 1160, "height": 900}, device_scale_factor=2)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(EXPLORE)
        page.wait_for_selector("#map svg")
        page.screenshot(path=str(OUT / "explore_full_page.png"), full_page=True)
        for section in ("map", "peers", "funnel"):
            page.locator(f"section:has(#{section})").screenshot(path=str(OUT / f"explore_{section}.png"))
        page.select_option("#county-select", "Trinity")
        page.locator("section:has(#peers)").screenshot(path=str(OUT / "explore_peers_trinity.png"))
        for name, query in CONDITIONS:
            page.goto(f"{EXPERIMENT}?{query}")
            page.wait_for_selector("#stimulus svg")
            page.locator(".participant").screenshot(path=str(OUT / f"{name}.png"))
        phone = browser.new_page(viewport={"width": 400, "height": 800}, device_scale_factor=2)
        phone.on("pageerror", lambda e: errors.append(str(e)))
        phone.goto(EXPLORE)
        phone.wait_for_selector("#map svg")
        phone.screenshot(path=str(OUT / "explore_phone.png"), full_page=True)
        browser.close()
    if errors:
        raise SystemExit(f"page errors: {errors}")
    print(f"saved screenshots to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
