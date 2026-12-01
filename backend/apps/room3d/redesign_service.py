"""
"Redesign my room", the way the Houzz app does it: optional photo of the room + a room type +
up to three styles → one redesign per style.

Everything comes from Claude. Claude cannot paint photos, so each redesign includes an
illustrated SVG render of the room (same layout as the photo when there is one), plus the
palette, finishes and a "shop the look" list with rough prices.
The SVG is checked against an allow-list before it leaves the server.
"""
import base64
import re
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

from apps.ai_design.floor_plan_service import prepare_image
from .claude import AIError, client_and_model, call_json
from .photo_service import decode_data_url, _clamp, HEX_RE

ROOM_TYPES = {
    'living_room': 'living room', 'bedroom': 'bedroom', 'kitchen': 'kitchen', 'bathroom': 'bathroom',
    'dining_room': 'dining room', 'home_office': 'home office', 'basement': 'basement',
}
STYLES = (
    'Modern', 'Scandinavian', 'Japandi', 'Mid-Century Modern', 'Industrial', 'Farmhouse',
    'Coastal', 'Bohemian', 'Traditional', 'Transitional', 'Mediterranean', 'Art Deco',
)
MAX_STYLES = 3
MAX_IDEA_CHARS = 500
SHOP_CATEGORIES = ('furniture', 'lighting', 'decor', 'textiles', 'flooring', 'paint', 'fixtures', 'storage')

SYSTEM_PROMPT = (
    'You are a senior interior designer and a skilled SVG illustrator. '
    'You redesign rooms and draw clean, attractive perspective illustrations of them. '
    'Answer with one JSON object only, no prose, no markdown.'
)


def build_prompt(room_label, style, idea, has_photo):
    photo_part = (
        'The photo shows the client\'s current room. Keep its architecture: the same camera angle, '
        'walls, windows, doors and overall layout. Change the finishes, colours, furniture, lighting and decor.'
        if has_photo else
        'There is no photo. Invent a realistic, typical room of this type.'
    )
    return f"""Redesign this {room_label} in the "{style}" style.
{photo_part}
Client wishes: {idea or 'none given'}

Return JSON exactly in this shape:
{{
  "is_room": true,
  "reason": "",
  "title": "short catchy name for this design",
  "concept": "2-3 sentences on the idea of the design",
  "changes": ["what changes compared to the current room", "..."],   // 3-6 items
  "palette": [{{"name": "Warm white", "hex": "#f4efe6", "role": "walls"}}],   // 4-6 colours
  "materials": [{{"surface": "floor", "material": "white oak planks", "finish": "matte"}}],   // 3-6
  "shop_the_look": [
    {{"name": "Linen 3-seat sofa", "category": one of {list(SHOP_CATEGORIES)},
      "description": "one short sentence", "color": "#rrggbb", "price_low": 900, "price_high": 1600}}
  ],   // 6-10 items, prices in USD for mid-market retail
  "svg": "<svg ...>...</svg>"
}}

Rules for "svg":
- viewBox="0 0 800 560", no width/height attributes, no text, no scripts, no images, no external links.
- A two-point or one-point perspective view of the redesigned room filling the whole canvas:
  floor, walls, ceiling, windows with light, and every main item from shop_the_look drawn as simple shapes.
- Use the palette colours, <linearGradient>/<radialGradient> for light and soft shadows, and keep it under 14000 characters.
If a photo is given and it is not an indoor room, return {{"is_room": false, "reason": "..."}}."""


# ── SVG allow-list ────────────────────────────────────────────────────
SVG_NS = 'http://www.w3.org/2000/svg'
ALLOWED_TAGS = {
    'svg', 'g', 'defs', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
    'linearGradient', 'radialGradient', 'stop', 'clipPath', 'filter', 'feGaussianBlur', 'feOffset',
    'feMerge', 'feMergeNode', 'feFlood', 'feComposite', 'feBlend', 'feColorMatrix', 'feDropShadow', 'title',
}
ALLOWED_ATTRS = {
    'id', 'viewBox', 'preserveAspectRatio', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry',
    'width', 'height', 'd', 'points', 'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width',
    'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'opacity', 'transform',
    'offset', 'stop-color', 'stop-opacity', 'gradientUnits', 'gradientTransform', 'spreadMethod', 'fx', 'fy',
    'clip-path', 'clipPathUnits', 'filter', 'stdDeviation', 'dx', 'dy', 'in', 'in2', 'result', 'mode',
    'operator', 'values', 'type', 'flood-color', 'flood-opacity', 'k1', 'k2', 'k3', 'k4', 'filterUnits',
}
MAX_SVG_CHARS = 60_000
# url() may only point inside the same SVG (gradients, filters, clip paths)
BAD_VALUE_RE = re.compile(r'url\(\s*(?!#)|javascript:|expression\(|@import', re.I)


def _local(tag):
    return tag.split('}', 1)[1] if '}' in tag else tag


def sanitize_svg(svg):
    """Return a safe SVG string, or '' when it cannot be made safe."""
    if not isinstance(svg, str) or len(svg) > MAX_SVG_CHARS:
        return ''
    svg = svg.strip()
    if '<!DOCTYPE' in svg.upper() or '<!ENTITY' in svg.upper():
        return ''
    try:
        root = ET.fromstring(svg)
    except ET.ParseError:
        return ''
    if _local(root.tag) != 'svg':
        return ''

    def clean(el):
        for child in list(el):
            if not isinstance(child.tag, str) or _local(child.tag) not in ALLOWED_TAGS:
                el.remove(child)
            else:
                clean(child)
        for name, value in list(el.attrib.items()):
            if _local(name) not in ALLOWED_ATTRS or BAD_VALUE_RE.search(value):
                del el.attrib[name]
        el.tag = f'{{{SVG_NS}}}{_local(el.tag)}'
        el.text = None if _local(el.tag) != 'title' else (el.text or '')[:80]
        el.tail = None

    clean(root)
    root.attrib.pop('width', None)
    root.attrib.pop('height', None)
    root.set('viewBox', root.get('viewBox') or '0 0 800 560')
    ET.register_namespace('', SVG_NS)
    return ET.tostring(root, encoding='unicode')


def _text(value, limit):
    return str(value or '').strip()[:limit]


def _list_field(data, name):
    value = data.get(name)
    return value if isinstance(value, list) else []


def normalize_variation(data, style):
    data = data if isinstance(data, dict) else {}
    palette = []
    for c in _list_field(data, 'palette'):
        if isinstance(c, dict) and HEX_RE.match(str(c.get('hex') or '')):
            palette.append({'name': _text(c.get('name'), 40), 'hex': c['hex'].lower(), 'role': _text(c.get('role'), 30)})
    materials = [
        {'surface': _text(m.get('surface'), 30), 'material': _text(m.get('material'), 80), 'finish': _text(m.get('finish'), 40)}
        for m in _list_field(data, 'materials') if isinstance(m, dict) and m.get('material')
    ]
    shop = []
    for s in _list_field(data, 'shop_the_look'):
        if not isinstance(s, dict) or not s.get('name'):
            continue
        lo = _clamp(s.get('price_low'), 0, 100_000, 0)
        hi = _clamp(s.get('price_high'), 0, 100_000, lo)
        cat = str(s.get('category') or '').lower()
        shop.append({
            'name': _text(s.get('name'), 80),
            'category': cat if cat in SHOP_CATEGORIES else 'decor',
            'description': _text(s.get('description'), 160),
            'color': s['color'].lower() if HEX_RE.match(str(s.get('color') or '')) else '',
            'price_low': int(min(lo, hi)), 'price_high': int(max(lo, hi)),
        })
    return {
        'style': style,
        'title': _text(data.get('title'), 80) or f'{style} redesign',
        'concept': _text(data.get('concept'), 600),
        'changes': [_text(c, 160) for c in _list_field(data, 'changes') if isinstance(c, str) and c.strip()][:8],
        'palette': palette[:8],
        'materials': materials[:8],
        'shop_the_look': shop[:12],
        'total_low': sum(s['price_low'] for s in shop[:12]),
        'total_high': sum(s['price_high'] for s in shop[:12]),
        'svg': sanitize_svg(data.get('svg')),
    }


class RoomRedesignService:

    def __init__(self):
        self.client, self.model = client_and_model(
            'AI redesign is not set up on the server (ANTHROPIC_API_KEY is missing).'
        )

    def _one(self, image_block, room_label, style, idea):
        content = ([image_block] if image_block else []) + [
            {'type': 'text', 'text': build_prompt(room_label, style, idea, bool(image_block))},
        ]
        data, tokens = call_json(self.client, self.model, SYSTEM_PROMPT, content, max_tokens=8000)
        if data.get('is_room') is False:
            raise AIError(data.get('reason') or 'This does not look like a photo of a room.', 422)
        return normalize_variation(data, style), tokens

    def redesign(self, room_type, styles, idea='', image=None):
        image_block = None
        if image:
            image_bytes, media_type, _ = prepare_image(decode_data_url(image))
            image_block = {'type': 'image', 'source': {
                'type': 'base64', 'media_type': media_type,
                'data': base64.b64encode(image_bytes).decode('ascii'),
            }}
        room_label = ROOM_TYPES.get(room_type, 'room')
        # one Claude call per style, side by side, so three styles take about as long as one
        with ThreadPoolExecutor(max_workers=MAX_STYLES) as pool:
            futures = [pool.submit(self._one, image_block, room_label, s, idea) for s in styles]
            results, errors = [], []
            for f in futures:
                try:
                    results.append(f.result())
                except AIError as e:
                    errors.append(e)
        if not results:
            raise errors[0]
        return [r for r, _ in results], sum(t for _, t in results)
