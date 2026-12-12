"""Optional end-to-end test: python -m pip install playwright; then python -m playwright install chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"), args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 390, "height": 844}, accept_downloads=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((Path(__file__).resolve().parents[1] / "app.html").as_uri())
    page.get_by_role("button", name="Validate import").click()
    expect(page.locator("#accepted")).to_have_text("3")
    expect(page.locator("#status")).to_have_text("northstar · Preview #1 · New result")
    page.get_by_role("button", name="Validate import").click()
    expect(page.locator("#status")).to_have_text("northstar · Preview #1 · Reused unchanged result")
    with page.expect_download() as download:
        page.get_by_role("button", name="Download clean CSV").click()
    assert '"N-100","ava@example.test","19.95","USD"' in download.value.path().read_text()
    with page.expect_download() as download:
        page.get_by_role("button", name="Download rejects CSV").click()
    assert "INVALID_EMAIL" in download.value.path().read_text()
    page.locator("#source").fill(page.locator("#source").input_value().replace("not-an-email", "valid@example.test"))
    page.get_by_role("button", name="Validate import").click()
    expect(page.locator("#accepted")).to_have_text("4")
    expect(page.locator("#status")).to_have_text("northstar · Preview #2 · New result")
    page.locator("#example").select_option("rivermill")
    page.get_by_role("button", name="Validate import").click()
    expect(page.locator("#status")).to_have_text("rivermill · Preview #1 · New result")
    expect(page.locator("#rows")).to_contain_text("DUPLICATE_ORDER_ID")
    page.locator("#field-email").select_option("iso")
    page.get_by_role("button", name="Validate import").click()
    expect(page.locator("#error")).to_contain_text("different source column")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    assert not errors, errors
    print("Chromium smoke: mobile layout, two tenants, mapping errors, retry, replay and both downloads passed.")
