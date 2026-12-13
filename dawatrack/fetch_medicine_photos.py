import csv
import os
import time
from urllib.parse import urlparse
import requests

OUTPUT_DIR = os.path.join("frontend", "public", "images")
CSV_PATH = os.path.join("backend", "catalog", "data", "medicines.csv")
COMMONS_API = "https://commons.wikimedia.org/w/api.php"

HEADERS = {
    "User-Agent": "DawaTrackImageFetcher/1.0 (https://example.local; local-dev)"
}

MEDICINES = [
    ("paracetamol-500", "Paracetamol tablets blister pack"),
    ("ibuprofen-400", "Ibuprofen tablets"),
    ("diclofenac-50", "Diclofenac tablets"),
    ("aspirin-300", "Aspirin tablets"),
    ("amoxicillin-500", "Amoxicillin capsules"),
    ("azithromycin-500", "Azithromycin tablets"),
    ("ciprofloxacin-500", "Ciprofloxacin tablets"),
    ("doxycycline-100", "Doxycycline capsules"),
    ("cefuroxime-250", "Cefuroxime tablets"),
    ("artemether-lumefantrine", "Artemether lumefantrine tablets"),
    ("artesunate-injection-60", "Artesunate vial injection"),
    ("cetirizine-10", "Cetirizine tablets"),
    ("loratadine-10", "Loratadine tablets"),
    ("chlorpheniramine-4", "Chlorpheniramine tablets"),
    ("omeprazole-20", "Omeprazole capsules"),
    ("loperamide-2", "Loperamide capsules"),
    ("ors-sachet", "Oral rehydration salts sachet"),
    ("antacid-suspension", "Antacid suspension bottle"),
    ("vitamin-c-100", "Ascorbic acid vitamin C tablets"),
    ("ferrous-folic-acid", "Ferrous sulfate tablets"),
    ("vitamin-d3-1000", "Cholecalciferol softgel capsules"),
    ("vitamin-b-complex", "Vitamin B complex tablets"),
    ("amlodipine-5", "Amlodipine tablets"),
    ("losartan-50", "Losartan tablets"),
    ("hydrochlorothiazide-25", "Hydrochlorothiazide tablets"),
    ("atorvastatin-20", "Atorvastatin tablets"),
    ("metformin-500", "Metformin tablets"),
    ("glibenclamide-5", "Glibenclamide tablets"),
    ("insulin-nph", "Insulin vial"),
    ("salbutamol-inhaler", "Salbutamol inhaler"),
    ("cold-relief-syrup", "Cough syrup bottle"),
    ("guaifenesin-syrup", "Guaifenesin syrup bottle"),
    ("clotrimazole-cream", "Clotrimazole cream tube"),
    ("hydrocortisone-cream", "Hydrocortisone cream tube"),
    ("calamine-lotion", "Calamine lotion bottle"),
    ("albendazole-400", "Albendazole tablets"),
    ("mebendazole-100", "Mebendazole tablets"),
    ("levonorgestrel-1-5", "Levonorgestrel tablet"),
    ("combined-oral-contraceptive", "Oral contraceptive blister pack"),
    ("povidone-iodine-solution", "Povidone iodine bottle"),
    ("chlorhexidine-solution", "Chlorhexidine antiseptic bottle"),
    ("sterile-gauze-bandages", "Sterile gauze bandage"),
]


def detect_extension(url: str, content_type: str) -> str:
    ct = (content_type or "").lower()
    if "png" in ct:
        return ".png"
    if "webp" in ct:
        return ".webp"
    if "jpeg" in ct or "jpg" in ct:
        return ".jpg"

    ext = os.path.splitext(urlparse(url).path)[1].lower()
    if ext in {".jpg", ".jpeg", ".png", ".webp"}:
        return ".jpg" if ext == ".jpeg" else ext
    return ".jpg"


def search_commons_image(query: str) -> str | None:
    params = {
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrsearch": f"filetype:bitmap {query}",
        "gsrnamespace": 6,
        "gsrlimit": 3,
        "prop": "imageinfo",
        "iiprop": "url|mime",
        "iiurlwidth": 800,
    }
    resp = requests.get(COMMONS_API, params=params, headers=HEADERS, timeout=20)
    resp.raise_for_status()
    data = resp.json()

    pages = data.get("query", {}).get("pages", {})
    for page in pages.values():
        infos = page.get("imageinfo") or []
        if not infos:
            continue
        info = infos[0]
        mime = (info.get("mime") or "").lower()
        if "svg" in mime:
            continue
        url = info.get("thumburl") or info.get("url")
        if url:
            return url
    return None


def sync_csv_image_paths(csv_path: str, saved_paths: dict[str, str]) -> None:
    if not os.path.exists(csv_path):
        print(f"[INFO] {csv_path} not found; skipping CSV sync.")
        return

    with open(csv_path, mode="r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames or []
        rows = list(reader)

    if not rows or "image" not in fieldnames:
        print(f"[INFO] No 'image' column in {csv_path}; skipping CSV sync.")
        return

    updated_count = 0
    for row in rows:
        raw_name = (row.get("name") or "").strip().lower()
        for slug, web_path in saved_paths.items():
            tokens = [t for t in slug.split("-") if not t.isdigit()]
            if tokens and all(tok in raw_name for tok in tokens[:2]):
                row["image"] = web_path
                updated_count += 1
                break

    with open(csv_path, mode="w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    print(f"[CSV]  Updated {updated_count} row(s) in {csv_path}.")


def main() -> None:
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    saved_paths: dict[str, str] = {}
    misses: list[str] = []

    for slug, query in MEDICINES:
        try:
            img_url = search_commons_image(query)
            if not img_url:
                print(f"[MISS] {slug} <- '{query}'")
                misses.append(slug)
                time.sleep(0.6)
                continue

            img_resp = requests.get(img_url, headers=HEADERS, timeout=25)
            img_resp.raise_for_status()

            ext = detect_extension(img_url, img_resp.headers.get("Content-Type", ""))
            filename = f"{slug}{ext}"
            disk_path = os.path.join(OUTPUT_DIR, filename)

            with open(disk_path, "wb") as out_file:
                out_file.write(img_resp.content)

            saved_paths[slug] = f"/images/{filename}"
            print(f"[OK]   {filename}")
        except Exception as exc:
            print(f"[ERR]  {slug}: {exc}")
            misses.append(slug)

        time.sleep(0.8)

    print(f"\nDownloaded {len(saved_paths)}/{len(MEDICINES)} images into {OUTPUT_DIR}.")
    if misses:
        print("Items needing manual photo check/replacement:", ", ".join(misses))

    sync_csv_image_paths(CSV_PATH, saved_paths)


if __name__ == "__main__":
    main()
