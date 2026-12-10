"""Run with Python Playwright and its Chromium browser installed."""
import os
from pathlib import Path
import subprocess
import tempfile

from playwright.sync_api import expect, sync_playwright


def main():
    root = Path(__file__).resolve().parents[1]
    with tempfile.TemporaryDirectory(prefix="inventory-ui-") as tmp:
        api = subprocess.Popen(
            ["node", "--input-type=module", "-e",
             "import {createApp} from './api.mjs';"
             "createApp(process.env.TEST_DB).listen(0,'127.0.0.1',function(){"
             "console.log(this.address().port);});"],
            cwd=root, env={**os.environ, "TEST_DB": str(Path(tmp) / "test.sqlite")},
            stdout=subprocess.PIPE, text=True,
        )
        web = None
        try:
            port = int(api.stdout.readline())
            with sync_playwright() as p:
                browser = p.chromium.launch()
                page = browser.new_page(viewport={"width": 1140, "height": 820})
                web = subprocess.Popen(
                    ["node", "web/server.mjs"], cwd=root,
                    env={**os.environ, "PORT": "0", "INVENTORY_API": f"http://127.0.0.1:{port}",
                         "INVENTORY_TEST_PORT": "1"},
                    stdout=subprocess.PIPE, text=True,
                )
                page.goto("http://127.0.0.1:" + web.stdout.readline().strip())
                expect(page.get_by_text("Belum ada barang.", exact=False)).to_be_visible()
                for name, qty in [("Kabel LAN", "3"), ("Adaptor USB-C", "0"), ("Laptop praktikum", "18")]:
                    page.get_by_role("button", name="Tambah barang").click()
                    page.get_by_label("Nama barang", exact=True).fill(name)
                    page.get_by_label("Jumlah", exact=True).fill(qty)
                    page.get_by_role("button", name="Simpan barang").click()
                    expect(page.get_by_role("cell", name=name, exact=True)).to_be_visible()
                expect(page.locator("#units")).to_have_text("21")
                search = page.get_by_role("searchbox")
                status_filter = page.get_by_label("Filter status stok")
                page.get_by_role("button", name="Habis · 1", exact=True).click()
                expect(status_filter).to_have_value("empty")
                expect(page.get_by_role("cell", name="Adaptor USB-C", exact=True)).to_be_visible()
                page.get_by_role("button", name="Semua · 3", exact=True).click()
                search.fill("kAbEL")
                expect(page.locator("tbody tr")).to_have_count(1)
                expect(page.get_by_role("cell", name="Kabel LAN", exact=True)).to_be_visible()
                status_filter.select_option("empty")
                expect(page.get_by_text("Tidak ada barang yang cocok.")).to_be_visible()
                search.fill("")
                expect(page.get_by_role("cell", name="Adaptor USB-C", exact=True)).to_be_visible()
                status_filter.select_option("low")
                expect(page.get_by_role("cell", name="Kabel LAN", exact=True)).to_be_visible()
                page.get_by_role("button", name="Edit Kabel LAN").click()
                page.get_by_label("Nama barang", exact=True).fill("Kabel LAN Cat6")
                page.get_by_label("Jumlah", exact=True).fill("8")
                page.get_by_role("button", name="Simpan barang").click()
                expect(page.get_by_text("Tidak ada barang yang cocok.")).to_be_visible()
                status_filter.select_option("ready")
                expect(page.get_by_role("cell", name="Kabel LAN Cat6", exact=True)).to_be_visible()
                expect(page.locator("#units")).to_have_text("26")
                page.get_by_role("button", name="Hapus Kabel LAN Cat6").click()
                page.get_by_role("button", name="Batal").click()
                expect(page.get_by_role("cell", name="Kabel LAN Cat6", exact=True)).to_be_visible()
                page.get_by_role("button", name="Hapus Kabel LAN Cat6").click()
                page.get_by_role("button", name="Hapus barang", exact=True).click()
                expect(page.get_by_role("cell", name="Kabel LAN Cat6", exact=True)).to_have_count(0)
                expect(page.locator("#units")).to_have_text("18")
                page.reload()
                expect(page.get_by_role("cell", name="Laptop praktikum", exact=True)).to_be_visible()
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                api.terminate()
                api.wait(timeout=5)
                page.reload()
                expect(page.get_by_text("API sedang tidak tersedia. Coba lagi.")).to_be_visible()
                expect(page.get_by_role("button", name="Muat ulang daftar")).to_be_visible()
                browser.close()
                print("PASS: add, search, combined filters, edit, cancel/delete, reload, mobile width, offline state")
        finally:
            for process in (web, api):
                if process is not None and process.poll() is None:
                    process.terminate()
                    process.wait(timeout=5)


if __name__ == "__main__":
    main()
