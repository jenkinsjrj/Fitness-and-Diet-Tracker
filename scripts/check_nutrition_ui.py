"""Check the FitTrack nutrition pages against a running seeded development app.

Install once: python -m pip install playwright
              python -m playwright install chromium
Run:          python scripts/check_nutrition_ui.py
"""

import argparse
import re
from datetime import date, timedelta
from math import isclose

from playwright.sync_api import expect, sync_playwright


def run(page, origin, day):
    url = origin.rstrip("/")
    selected = day.isoformat()
    other_date = (day - timedelta(days=1)).isoformat()
    created_id = None

    def select_day(path):
        page.goto(url + path)
        page.get_by_label("Date", exact=True).fill(selected)

    def remaining():
        value = page.get_by_test_id("remaining-calories")
        expect(value).to_be_visible()
        return float(value.inner_text())

    try:
        select_day("/nutrition")
        original_remaining = remaining()
        original_eaten = float(page.get_by_test_id("calories-eaten").inner_text())
        page.get_by_label("Food", exact=True).select_option(label="Oatmeal (1 cup cooked)")
        page.get_by_label("Servings", exact=True).fill("0")
        page.get_by_role("button", name="Save meal").click()
        assert not page.get_by_label("Servings", exact=True).evaluate("(input) => input.validity.valid")
        page.get_by_label("Servings", exact=True).fill("0.5")
        page.get_by_role("button", name="Add another food").click()
        page.get_by_label("Food", exact=True).nth(1).select_option(label="Egg (1 large egg)")

        with page.expect_response(lambda r: r.url.endswith("/api/meals") and r.request.method == "POST") as saved:
            page.get_by_role("button", name="Save meal").click()
        response = saved.value
        assert response.status == 201, response.text()
        created_id = int(response.json()["meal"]["id"])
        meal = page.locator(f'[data-meal-id="{created_id}"]')
        expect(meal).to_contain_text("Oatmeal")
        expect(meal).to_contain_text("Egg")
        # Seed values: half a serving of oatmeal (77 kcal) plus one egg (72 kcal).
        assert isclose(float(page.get_by_test_id("calories-eaten").inner_text()), original_eaten + 149)
        assert isclose(remaining(), original_remaining - 149)

        page.get_by_label("Date", exact=True).fill(other_date)
        expect(page.get_by_role("heading", name="Meal History")).to_be_visible()
        expect(meal).to_have_count(0)
        select_day("/recommendations")
        assert isclose(remaining(), original_remaining - 149)
        section = page.locator("section").filter(has=page.get_by_role("heading", name="Recommended Foods"))
        expect(section.locator("p")).to_have_text(re.compile(r"\S"))
        suggestions = section.get_by_role("listitem").all_text_contents()
        if original_remaining - 149 >= 72:
            assert any("Egg" in item for item in suggestions), "A one-egg serving should fit"
        for suggestion in suggestions:
            kcal = float(re.search(r"([\d.]+) kcal$", suggestion).group(1))
            assert kcal <= original_remaining - 149

        select_day("/nutrition")
        with page.expect_response(lambda r: r.url.endswith(f"/api/meals/{created_id}") and r.request.method == "DELETE") as deleted:
            meal.get_by_role("button", name="Delete meal").click()
        assert deleted.value.ok, deleted.value.text()
        created_id = None
        expect(page.get_by_role("heading", name="Meal History")).to_be_visible()
        expect(meal).to_have_count(0)
        assert isclose(remaining(), original_remaining)
        select_day("/recommendations")
        assert isclose(remaining(), original_remaining)
    finally:
        if created_id is not None:
            cleanup = page.request.delete(f"{url}/api/meals/{created_id}")
            if not cleanup.ok and cleanup.status != 404:
                raise RuntimeError(f"Unable to clean up test meal {created_id}: {cleanup.status}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://localhost:5173")
    parser.add_argument("--date", type=date.fromisoformat, default=date(2026, 11, 3))
    parser.add_argument("--chromium", help="Optional path to an installed Chromium executable")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.chromium)
        try:
            run(browser.new_page(), args.url, args.date)
        finally:
            browser.close()
    print("Nutrition and recommendation checks passed.")
