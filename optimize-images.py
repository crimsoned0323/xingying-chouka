"""Build size-bounded display copies; retain approved originals and provenance."""
import concurrent.futures, hashlib, json
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parent
data = json.loads((root / 'people-data.js').read_text(encoding='utf-8').split('=', 1)[1].strip().removesuffix(';'))
photos = {p['localPath']: p for person in data['people'] for p in [person.get('portrait'), *person.get('gallery', [])] if p}
output = root / 'assets' / 'portrait-display'
output.mkdir(parents=True, exist_ok=True)

def convert(item):
    relative, photo = item
    original = root / relative
    digest = hashlib.sha256(original.read_bytes()).hexdigest()
    assert digest == photo['sha256'], relative
    variants = {}
    with Image.open(original) as opened:
        image = ImageOps.exif_transpose(opened).convert('RGB')
        for kind, size, quality in [('thumb', (360, 540), 78), ('display', (960, 1440), 86)]:
            target = output / f'{digest[:24]}-{kind}.webp'
            scaled = image.copy()
            scaled.thumbnail(size, Image.Resampling.LANCZOS)
            if not target.exists():
                scaled.save(target, 'WEBP', quality=quality, method=4)
            variants[kind] = {'path': target.relative_to(root).as_posix(), 'width': scaled.width, 'height': scaled.height}
    return relative, variants, original.stat().st_size

with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    results = list(pool.map(convert, photos.items()))
mapping = {key: value for key, value, _ in results}
(root / 'portrait-variants.js').write_text('window.HOSHI_IMAGE_VARIANTS = '+json.dumps(mapping, separators=(',', ':'))+';\n', encoding='utf-8')
report = {'photos': len(mapping), 'originalBytes': sum(size for _, _, size in results)}
for kind in ['thumb', 'display']:
    report[kind+'Bytes'] = sum((root / v[kind]['path']).stat().st_size for v in mapping.values())
(root / 'image-optimization-summary.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
print(json.dumps(report))
