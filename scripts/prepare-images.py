"""Build small WebP views from the published catalogue without changing the originals."""
import io
import json
import re
from pathlib import Path
from shutil import copyfile

from PIL import Image, ImageCms, ImageOps

DIST = Path(__file__).resolve().parent.parent / "dist"
PHOTO_PATH = re.compile(r"collection/photos/[a-z0-9][a-z0-9-]*\.(?:jpe?g|png|webp)", re.I)
build = set()


def add(path, *sizes):
    if isinstance(path, str) and PHOTO_PATH.fullmatch(path):
        build.update((path, width, quality) for width, quality in sizes)


for record in json.loads((DIST / "collection/index.json").read_text(encoding="utf-8")):
    paths = (record.get("previewPhoto"), record.get("thumbnail"), record.get("photo"))
    cover = next((path for path in paths if isinstance(path, str) and PHOTO_PATH.fullmatch(path)), None)
    add(cover, (360, 80), (560, 86))
    for path in [record.get("photo"), *(record.get("photos") or [])]:
        add(path, (176, 79))
    for reference in record.get("referencePhotos") or []:
        if reference and not reference.get("sourceOnly"):
            add(reference.get("src"), (720, 83))

# Fixed editorial photos have desktop and phone layouts distinct from their record pages.
for path in re.findall(r'<img src="(collection/photos/[^"]+)"[^>]+data-story-photo', (DIST / "index.html").read_text(encoding="utf-8")):
    add(path, (520, 82), (960, 85))

srgb = ImageCms.createProfile("sRGB")
written = 0
for path, width, quality in sorted(build):
    source = DIST / path
    if not source.is_file():
        print(f"Preview skipped for missing source: {path}")
        continue
    destination = DIST / "collection/web" / f"{source.name}-{width}.webp"
    destination.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(source) as image:
        if source.suffix.lower() == ".webp" and image.width == width and width == 560:
            copyfile(source, destination)
            written += 1
            continue
        image = ImageOps.exif_transpose(image)
        if profile := image.info.get("icc_profile"):
            try:
                image = ImageCms.profileToProfile(image, io.BytesIO(profile), srgb, outputMode="RGB")
            except (ImageCms.PyCMSError, OSError, ValueError):
                image = image.convert("RGB")
        else:
            image = image.convert("RGB")
        # Thumbnail and reference markup does not declare an exact srcset width.
        output_width = min(width, image.width) if width in (176, 720) else width
        if image.width != output_width:
            height = max(1, round(image.height * output_width / image.width))
            image = image.resize((output_width, height), Image.Resampling.LANCZOS)
        image.save(destination, "WEBP", quality=quality, method=4)
        written += 1
print(f"Generated {written} WebP previews.")
