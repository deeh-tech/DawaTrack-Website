import csv
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from catalog.models import Medicine

ICONS = {
    "pain relief": "💊", "antibiotics": "💊", "antimalarials": "💊", "allergy": "🤧",
    "digestive health": "🧴", "vitamins & supplements": "🍊", "heart & blood pressure": "❤️",
    "diabetes": "🩸", "respiratory": "🫁", "skin & antifungal": "🧴", "antiparasitics": "💊",
    "reproductive health": "💊", "first aid": "🩹",
}
REQUIRED = ["name", "form"]


def truthy(value):
    return str(value or "").strip().lower() in ("yes", "y", "true", "1", "required", "rx")


class Command(BaseCommand):
    help = (
        "Import/update medicines from a CSV file (default: catalog/data/medicines.csv). "
        "Columns: name, generic, strength, form, category, description, prescription_required (yes/no), image. "
        "Safe to run repeatedly: a medicine is matched by name + strength + form."
    )

    def add_arguments(self, parser):
        parser.add_argument("--file", help="Path to your own CSV file")

    @transaction.atomic
    def handle(self, *args, **opts):
        path = Path(opts["file"]) if opts.get("file") else Path(__file__).resolve().parents[2] / "data" / "medicines.csv"
        if not path.exists():
            raise CommandError(f"File not found: {path}")

        created = updated = skipped = 0
        with open(path, newline="", encoding="utf-8-sig") as f:  # utf-8-sig also reads CSVs saved by Excel
            reader = csv.DictReader(f)
            missing = [c for c in REQUIRED if c not in (reader.fieldnames or [])]
            if missing:
                raise CommandError(f"CSV is missing column(s): {', '.join(missing)}")
            for n, row in enumerate(reader, start=2):
                row = {k.strip().lower(): (v or "").strip() for k, v in row.items() if k}
                if not row.get("name") or not row.get("form"):
                    self.stderr.write(f"Row {n}: name and form are required - skipped")
                    skipped += 1
                    continue
                values = {
                    "generic": row.get("generic", ""),
                    "category": row.get("category", ""),
                    "description": row.get("description", ""),
                    "prescription_required": truthy(row.get("prescription_required")),
                    "image_url": row.get("image", ""),
                    "is_active": True,
                }
                existing = Medicine.objects.filter(
                    name__iexact=row["name"], strength__iexact=row.get("strength", ""), form__iexact=row["form"]
                ).first()
                if existing:
                    for k, v in values.items():
                        if k == "image_url" and not v:
                            continue  # don't wipe an image added by hand
                        setattr(existing, k, v)
                    existing.save()
                    updated += 1
                else:
                    Medicine.objects.create(
                        name=row["name"], strength=row.get("strength", ""), form=row["form"],
                        icon=ICONS.get(values["category"].lower(), "💊"), **values,
                    )
                    created += 1
        self.stdout.write(self.style.SUCCESS(f"Medicines imported: {created} created, {updated} updated, {skipped} skipped."))
