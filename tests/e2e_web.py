"""Uji end-to-end meteraiku-web terhadap backend nyata (Playwright, Chromium).

Prasyarat: backend jalan di :8080 dengan IDENTITY_AUTO_APPROVE=false dan
ENVIRONMENT=local; Vite dev server di WEB_URL (default http://127.0.0.1:5173).
Alur: daftar -> OTP -> unggah identitas -> admin menyetujui -> PIN -> beli +
simulasi bayar -> unggah PDF -> posisikan & bubuhkan -> pindai QR -> verifikasi
publik -> unduh -> admin melihat pembubuhan -> admin menangguhkan -> sesi user berakhir.
"""
import io, os, random, sys, tempfile, time

import cv2
import numpy as np
import pymupdf
import requests
from PIL import Image
from playwright.sync_api import expect, sync_playwright

WEB = os.environ.get("WEB_URL", "http://127.0.0.1:5173")
API = os.environ.get("API_URL", "http://127.0.0.1:8080")
ADMIN_PHONE = os.environ.get("ADMIN_PHONE", "080000000000")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "admin12345")
OUT = os.environ.get("SHOT_DIR") or tempfile.mkdtemp(prefix="mkweb-")
os.makedirs(OUT, exist_ok=True)
PHONE = "0812" + "".join(random.choice("0123456789") for _ in range(8))
PASSWORD = "Rahasia123!"
PIN = "482916"

passed = 0
errors = []
pages = []
def ok(name):
    global passed
    passed += 1
    print(f"  ok  {name}")

def jpeg(color):
    buf = io.BytesIO()
    Image.new("RGB", (640, 400), color).save(buf, "JPEG")
    path = os.path.join(OUT, f"img-{color[0]}.jpg")
    open(path, "wb").write(buf.getvalue())
    return path

def make_pdf():
    path = os.path.join(OUT, "kontrak.pdf")
    doc = pymupdf.open()
    for i in range(2):
        p = doc.new_page(width=595, height=842)
        p.insert_text((72, 100), f"Perjanjian Kerja Sama - halaman {i + 1}", fontsize=18)
        p.insert_text((380, 700), "Tanda tangan:", fontsize=12)
    doc.save(path)
    return path

def decode_qr(png_bytes):
    img = cv2.imdecode(np.frombuffer(png_bytes, np.uint8), cv2.IMREAD_COLOR)
    texts, _ = cv2.wechat_qrcode_WeChatQRCode().detectAndDecode(img)
    return texts[0] if texts else None

def shot(page, name):
    page.screenshot(path=os.path.join(OUT, f"{name}.png"), full_page=True)

def main():
    pdf_path = make_pdf()
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        user_ctx = browser.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True)
        admin_ctx = browser.new_context(viewport={"width": 1280, "height": 900})
        u = user_ctx.new_page()
        a = admin_ctx.new_page()
        pages.extend([u, a])
        for p in (u, a):
            p.on("pageerror", lambda e: errors.append(str(e)))

        try:
            # --- Pendaftaran & OTP
            u.goto(f"{WEB}/")
            expect(u).to_have_url(f"{WEB}/masuk", timeout=10000)
            ok("rute terproteksi mengarah ke /masuk")
            u.get_by_role("link", name="Daftar").first.click()
            u.wait_for_url("**/daftar")
            u.fill("#phone", PHONE)
            u.fill("#password", PASSWORD)
            u.fill("#confirm", PASSWORD)
            u.check("input[type=checkbox]")
            u.get_by_role("button", name="Daftar").click()
            expect(u).to_have_url(f"{WEB}/verifikasi-otp?nomor={PHONE}", timeout=10000)
            otp = u.evaluate("sessionStorage.getItem('mk_dev_otp')")
            assert otp and len(otp) == 6, otp
            u.fill("#otp", otp)
            u.get_by_role("button", name="Verifikasi").click()
            expect(u).to_have_url(f"{WEB}/verifikasi-identitas", timeout=10000)
            ok("daftar + OTP -> verifikasi identitas")

            # --- Unggah identitas (ditinjau manual)
            u.set_input_files("[data-testid=ktp-input]", jpeg((200, 180, 150)))
            u.set_input_files("[data-testid=selfie-input]", jpeg((120, 160, 200)))
            u.get_by_role("button", name="Kirim untuk Verifikasi").click()
            expect(u.get_by_text("sedang ditinjau", exact=False).first).to_be_visible(timeout=10000)
            shot(u, "01-identitas-ditinjau")
            ok("identitas terkirim, status ditinjau")

            # --- Admin menyetujui
            a.goto(f"{WEB}/masuk")
            a.fill("#phone", ADMIN_PHONE)
            a.fill("#password", ADMIN_PASSWORD)
            a.get_by_role("button", name="Masuk").click()
            expect(a).to_have_url(f"{WEB}/admin", timeout=10000)
            expect(a.get_by_test_id("pending-cta")).to_be_visible()
            shot(a, "02-admin-dasbor")
            ok("admin masuk -> dasbor dengan pengajuan menunggu")
            a.get_by_test_id("pending-cta").click()
            expect(a).to_have_url(f"{WEB}/admin/verifikasi")
            a.get_by_test_id(f"review-{PHONE}").click()
            expect(a.get_by_alt_text("Foto KTP")).to_be_visible(timeout=10000)
            expect(a.get_by_alt_text("Swafoto dengan KTP")).to_be_visible()
            nat = a.get_by_alt_text("Foto KTP").evaluate("i => i.naturalWidth")
            assert nat == 640, nat
            shot(a, "03-admin-tinjau")
            ok("foto KTP & swafoto tampil di modal tinjauan")
            a.get_by_test_id("approve").click()
            expect(a.get_by_text("Pengajuan telah disetujui", exact=False)).to_be_visible(timeout=10000)
            ok("admin menyetujui pengajuan")

            # --- User dialihkan ke buat PIN (polling 10 dtk)
            expect(u).to_have_url(f"{WEB}/buat-pin", timeout=20000)
            ok("polling status -> /buat-pin setelah disetujui")
            u.keyboard.type("123456")
            expect(u.get_by_text("mudah ditebak", exact=False).first).to_be_visible(timeout=5000)
            ok("PIN mudah ditebak ditolak")
            u.wait_for_timeout(300)
            u.keyboard.type(PIN)
            u.wait_for_timeout(300)
            u.keyboard.type(PIN)
            expect(u).to_have_url(f"{WEB}/", timeout=10000)
            expect(u.get_by_test_id("balance")).to_contain_text("0")
            ok("PIN dibuat -> beranda, saldo 0")

            # --- Beli 2 e-Meterai
            u.get_by_role("link", name="Beli e-Meterai").first.click()
            u.get_by_role("button", name="Tambah").click()
            expect(u.get_by_test_id("total")).to_contain_text("22.000")
            u.get_by_role("button", name="Lanjutkan ke Pembayaran").click()
            u.wait_for_url("**/pembayaran/**")
            u.get_by_role("button", name="Virtual Account").click()
            expect(u.get_by_text("Menunggu pembayaran.", exact=False)).to_be_visible(timeout=10000)
            u.get_by_role("button", name="Simulasikan pembayaran berhasil").click()
            expect(u.get_by_text("Pembayaran berhasil", exact=False)).to_be_visible(timeout=10000)
            shot(u, "04-bayar-berhasil")
            ok("pesanan dibuat + dibayar (simulasi)")

            # --- Unggah PDF -> halaman bubuhkan
            u.get_by_role("link", name="Bubuhkan Dokumen").click()
            u.wait_for_url("**/dokumen?unggah=1")
            u.set_input_files("[data-testid=pdf-input]", pdf_path)
            u.wait_for_url("**/bubuhkan", timeout=15000)
            handle = u.get_by_test_id("stamp-handle")
            expect(handle).to_be_visible(timeout=15000)
            ok("PDF diunggah dan dirender pdf.js")

            # tarik ke zona tanda tangan -> diblokir
            box = handle.bounding_box()
            stage = u.locator(".stage").bounding_box()
            u.mouse.move(box["x"] + 10, box["y"] + 10)
            u.mouse.down()
            u.mouse.move(stage["x"] + stage["width"] - 20, stage["y"] + stage["height"] - 20, steps=8)
            u.mouse.up()
            expect(u.get_by_test_id("save-position")).to_be_disabled()
            expect(u.get_by_text("menutupi area tanda tangan", exact=False).first).to_be_visible()
            ok("posisi di zona tanda tangan diblokir")
            # kembali ke kiri bawah via keyboard
            handle.focus()
            for _ in range(14):
                u.keyboard.press("Shift+ArrowLeft")
            expect(u.get_by_test_id("save-position")).to_be_enabled()
            shot(u, "05-posisi")
            u.get_by_test_id("save-position").click()
            u.get_by_test_id("confirm-stamp").click()
            u.wait_for_timeout(200)
            u.keyboard.type("000000")  # PIN salah
            expect(u.get_by_role("alert")).to_be_visible(timeout=10000)
            ok("PIN salah ditolak")
            u.wait_for_timeout(300)
            u.keyboard.type(PIN)
            u.wait_for_url("**/dokumen/*?baru=1", timeout=20000)
            expect(u.get_by_text("Dokumen berhasil dibubuhi")).to_be_visible()
            code = u.get_by_test_id("public-code").inner_text().strip()
            assert code.startswith("MKU-"), code
            shot(u, "06-detail")
            ok(f"dokumen dibubuhi, kode {code}")

            # --- Pindai QR yang tampil di halaman
            qr_png = u.locator(".qr img").screenshot()
            url = decode_qr(qr_png)
            assert url and url.endswith(f"/v/{code}"), url
            ok("QR di halaman terbaca -> " + url)
            assert requests.get(url, timeout=10).status_code == 200
            r = requests.get(f"{API}/api/v1/verify/{code}", timeout=10).json()["data"]
            assert r["code"] == code and r["valid"] and r["sha256"], r
            verify_sha = r["sha256"]
            vp = browser.new_page()
            vp.goto(url)
            expect(vp.get_by_text(code).first).to_be_visible(timeout=10000)
            vp.screenshot(path=os.path.join(OUT, "06b-verifikasi-publik.png"), full_page=True)
            vp.close()
            ok("halaman verifikasi publik (/v/kode) menampilkan catatan pembubuhan")

            # --- Unduh & cek PDF hasil
            with u.expect_download() as dl:
                u.get_by_role("button", name="Unduh Dokumen").click()
            f = dl.value.path()
            import hashlib
            assert hashlib.sha256(open(f, "rb").read()).hexdigest() == verify_sha
            ok("SHA-256 berkas unduhan sama dengan catatan verifikasi")
            out = pymupdf.open(f)
            assert out.page_count == 2
            pix = out[1].get_pixmap(dpi=150)  # halaman 2 (dokumen 2 halaman; default halaman terakhir)
            stamped_url = decode_qr(pix.tobytes("png"))
            assert stamped_url and stamped_url.endswith(code), stamped_url
            ok("PDF terunduh, QR pada PDF terbaca")

            # --- Saldo berkurang
            u.get_by_role("link", name="Riwayat").first.click()
            expect(u.get_by_text("Saldo saat ini: 1 e-Meterai")).to_be_visible(timeout=10000)
            ok("riwayat: saldo 1 setelah pembubuhan")

            # --- Admin: daftar pembubuhan + tangguhkan
            a.goto(f"{WEB}/admin/pembubuhan")
            expect(a.get_by_role("link", name=code)).to_be_visible(timeout=10000)
            ok("admin melihat pembubuhan dengan kode yang sama")
            a.goto(f"{WEB}/admin/pengguna")
            a.fill("input[type=search]", PHONE)
            a.get_by_role("button", name="Cari").click()
            a.get_by_test_id(f"suspend-{PHONE}").click()
            a.get_by_test_id("confirm-suspend").click()
            expect(a.get_by_text("telah ditangguhkan", exact=False)).to_be_visible(timeout=10000)
            shot(a, "07-admin-tangguhkan")
            ok("admin menangguhkan pengguna")

            # sesi user dicabut -> diarahkan ke /masuk saat memuat data
            u.goto(f"{WEB}/dokumen")
            u.wait_for_url("**/masuk**", timeout=15000)
            ok("sesi pengguna yang ditangguhkan berakhir")
            u.fill("#phone", PHONE)
            u.fill("#password", PASSWORD)
            u.get_by_role("button", name="Masuk").click()
            expect(u.get_by_role("alert")).to_contain_text("ditangguhkan", timeout=10000)
            ok("masuk kembali ditolak: akun ditangguhkan")

            # --- Mobile layout sanity
            m = browser.new_context(viewport={"width": 390, "height": 844}).new_page()
            m.goto(f"{WEB}/masuk")
            sw = m.evaluate("document.documentElement.scrollWidth")
            assert sw <= 390, sw
            ok("tampilan ponsel tanpa scroll horizontal")

            assert not errors, errors
            ok("tidak ada error JavaScript di halaman")
        except Exception:
            for i, pg in enumerate(pages):
                try:
                    print("url", i, pg.url)
                    pg.screenshot(path=os.path.join(OUT, f"fail-{i}.png"), full_page=True)
                except Exception:
                    pass
            raise
        browser.close()
    print(f"\n{passed} lulus — tangkapan layar: {OUT}")

if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # noqa
        print("GAGAL:", repr(e)[:1500])
        print("JS errors:", errors)
        sys.exit(1)
