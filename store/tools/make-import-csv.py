"""Builds the WooCommerce import CSVs for the PPR Live store products.

Run from the repo root:  python3 store/tools/make-import-csv.py
Re-importing updates the existing products (matched by SKU) when you tick
"Update existing products" in Products > Import.
"""
import csv, os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
VERSION = "1.0.3"
UPDATED = "2026-12-27"
RAW = "https://raw.githubusercontent.com/dmaysr/pprlive/main/store/"
REL = "https://github.com/dmaysr/pprlive/releases/latest/download/"

PRODUCTS = [
    dict(
        folder="android", sku="PPR-LIVE-ANDROID",
        name="PPR Live: Primetime Power Radio App for Android",
        category="Apps > Android Apps",
        tags="radio app, live radio, android, apk, free app, internet radio, streaming, primetime power radio, ppr live, talk radio",
        images=[RAW + "ppr-live-apk-" + x + ".png" for x in ("main", "features", "install")],
        url=REL + f"PPR_Live-{VERSION}.apk", button="Download Free APK",
        attrs=[("Platform", "Android"), ("Version", VERSION), ("Requires", "Android 7.0 or newer"), ("File size", "1.5 MB"),
               ("File type", "APK"), ("Developer", "Primetime Power Radio"), ("License", "Free"), ("Ads", "None")],
        tagline="Primetime Power Radio, live on your Android phone", platforms="Android",
        seo=("PPR Live: Free Primetime Power Radio App for Android",
             "Listen to Primetime Power Radio live on Android. Free app, no ads or sign-up, always plays in real time. Download the PPR Live APK.",
             "Primetime Power Radio app"),
    ),
    dict(
        folder="windows", sku="PPR-LIVE-WINDOWS",
        name="PPR Live for Windows: Primetime Power Radio Desktop App",
        category="Apps > Windows Apps",
        tags="radio app, live radio, windows, desktop app, free app, internet radio, streaming, primetime power radio, ppr live, talk radio",
        images=[RAW + "windows/images/ppr-live-windows-" + x + ".png" for x in ("main", "features", "install")],
        url=REL + f"PPR-Live-Setup-{VERSION}.zip", button="Download for Windows",
        attrs=[("Platform", "Windows 10, Windows 11"), ("Version", VERSION), ("Requires", "64-bit Windows, internet connection"),
               ("File size", "108 MB (zip)"), ("File type", "ZIP (installer)"), ("Developer", "Primetime Power Radio"),
               ("License", "Free"), ("Ads", "None")],
        tagline="Primetime Power Radio, live on your Windows PC", platforms="Windows",
        seo=("PPR Live for Windows: Free Primetime Power Radio App",
             "Listen to Primetime Power Radio live on your Windows PC. Free desktop app with tray controls and a Links menu, always in real time. No ads or sign-up.",
             "Primetime Power Radio Windows app"),
    ),
]

for p in PRODUCTS:
    d = os.path.join(ROOT, p["folder"])
    long_ = open(os.path.join(d, "long-description.html"), encoding="utf-8").read().strip()
    short = open(os.path.join(d, "short-description.html"), encoding="utf-8").read().strip()
    t, desc, kw = p["seo"]
    row = {
        "Type": "external", "SKU": p["sku"], "Name": p["name"], "Published": "1", "Is featured?": "0",
        "Visibility in catalog": "visible", "Short description": short, "Description": long_,
        "Tax status": "none", "In stock?": "1", "Regular price": "0", "Categories": p["category"],
        "Tags": p["tags"], "Images": ", ".join(p["images"]), "External URL": p["url"], "Button text": p["button"],
        "Position": "0", "Allow customer reviews?": "1",
        # Apps & Plugins theme "App details" fields
        "Meta: _ap_tagline": p["tagline"], "Meta: _ap_version": VERSION, "Meta: _ap_updated": UPDATED,
        "Meta: _ap_platforms": p["platforms"], "Meta: _ap_accent": "#0000CC",
        # SEO plugins
        "Meta: _yoast_wpseo_title": t, "Meta: _yoast_wpseo_metadesc": desc, "Meta: _yoast_wpseo_focuskw": kw,
        "Meta: rank_math_title": t, "Meta: rank_math_description": desc, "Meta: rank_math_focus_keyword": kw,
    }
    for i, (n, v) in enumerate(p["attrs"], 1):
        row[f"Attribute {i} name"] = n
        row[f"Attribute {i} value(s)"] = v
        row[f"Attribute {i} visible"] = "1"
        row[f"Attribute {i} global"] = "0"
    out = os.path.join(d, f"ppr-live-{p['folder']}-woocommerce-import.csv")
    with open(out, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=list(row), quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerow(row)
    back = list(csv.DictReader(open(out, encoding="utf-8")))
    assert len(back) == 1 and back[0]["Description"] == long_ and back[0]["External URL"] == p["url"]
    print("wrote", os.path.relpath(out, ROOT), "|", len(row), "columns |", p["url"])
