"""
Floor plan AI service.

Step 1  analyze()  — Claude vision reads an uploaded plan image -> structured rooms/openings
Step 2  generate() — Claude designs a NEW layout from that analysis + the user's description

Coordinates are metres, origin = top-left of the building, x -> right, y -> down.
Every room is an axis-aligned rectangle {x, y, w, h}.
"""
import base64
import io
import json
import re

import anthropic
from django.conf import settings
from PIL import Image, ImageOps

MAX_UPLOAD_BYTES = 10 * 1024 * 1024      # reject bigger uploads
MAX_EDGE_PX = 1568                       # Claude's recommended max image edge
MAX_SEND_BYTES = 4_500_000               # stay below the API's 5 MB image limit
ALLOWED_FORMATS = {'JPEG': 'image/jpeg', 'PNG': 'image/png', 'WEBP': 'image/webp', 'GIF': 'image/png'}

ROOM_TYPES = {
    'living', 'kitchen', 'dining', 'bedroom', 'bathroom', 'toilet', 'hallway', 'entry',
    'office', 'storage', 'laundry', 'balcony', 'garage', 'utility', 'other',
}
OPENING_KINDS = {'door', 'window', 'opening'}


class FloorPlanError(Exception):
    """Raised for any user-facing floor plan failure."""

    def __init__(self, message, status_code=400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


# ─────────────────────────────────────────────────────────────────────
# Image preparation
# ─────────────────────────────────────────────────────────────────────

def prepare_image(uploaded_file):
    """
    Validate + normalise an uploaded image.
    Returns (bytes, media_type, extension).
    """
    if uploaded_file.size > MAX_UPLOAD_BYTES:
        raise FloorPlanError('Image is too large (max 10 MB).')

    try:
        img = Image.open(uploaded_file)
        img.load()
    except Exception:
        raise FloorPlanError('That file is not a readable image. Please upload a PNG, JPG or WebP.')

    if img.format not in ALLOWED_FORMATS:
        raise FloorPlanError('Unsupported image type. Please upload a PNG, JPG or WebP.')

    img = ImageOps.exif_transpose(img)
    if max(img.size) > MAX_EDGE_PX:
        img.thumbnail((MAX_EDGE_PX, MAX_EDGE_PX), Image.LANCZOS)

    # Flatten transparency onto white — plans are usually dark lines on white
    if img.mode in ('RGBA', 'LA', 'P'):
        rgba = img.convert('RGBA')
        bg = Image.new('RGB', rgba.size, (255, 255, 255))
        bg.paste(rgba, mask=rgba.split()[-1])
        img = bg
    elif img.mode != 'RGB':
        img = img.convert('RGB')

    buf = io.BytesIO()
    img.save(buf, format='PNG', optimize=True)
    if buf.tell() <= MAX_SEND_BYTES:
        return buf.getvalue(), 'image/png', 'png'

    for quality in (90, 80, 70):
        buf = io.BytesIO()
        img.save(buf, format='JPEG', quality=quality)
        if buf.tell() <= MAX_SEND_BYTES:
            return buf.getvalue(), 'image/jpeg', 'jpg'
    raise FloorPlanError('Image is too detailed to process. Try a smaller or cropped image.')


# ─────────────────────────────────────────────────────────────────────
# JSON helpers
# ─────────────────────────────────────────────────────────────────────

def _extract_json(text):
    text = (text or '').strip()
    fence = re.search(r'```(?:json)?\s*(.*?)```', text, re.S)
    if fence:
        text = fence.group(1).strip()
    start, end = text.find('{'), text.rfind('}')
    if start == -1 or end == -1 or end <= start:
        raise ValueError('No JSON object found')
    return json.loads(text[start:end + 1])


def _num(value, default=0.0):
    try:
        n = float(value)
        if n != n or n in (float('inf'), float('-inf')):
            return default
        return n
    except (TypeError, ValueError):
        return default


def _str(value, default='', limit=300):
    return str(value).strip()[:limit] if value is not None else default


def _str_list(value, limit=12, item_limit=400):
    if not isinstance(value, list):
        return []
    return [_str(v, limit=item_limit) for v in value[:limit] if v]


def normalize_plan(plan):
    """Coerce Claude's plan JSON into a clean, renderer-safe structure."""
    plan = plan if isinstance(plan, dict) else {}
    rooms = []
    for i, r in enumerate(plan.get('rooms') or []):
        if not isinstance(r, dict):
            continue
        w, h = _num(r.get('w')), _num(r.get('h'))
        if w < 0.5 or h < 0.5:
            continue
        rtype = _str(r.get('type'), 'other', 30).lower()
        rooms.append({
            'id': _str(r.get('id'), f'r{i + 1}', 30),
            'name': _str(r.get('name'), f'Room {i + 1}', 60),
            'type': rtype if rtype in ROOM_TYPES else 'other',
            'x': round(max(_num(r.get('x')), 0), 2),
            'y': round(max(_num(r.get('y')), 0), 2),
            'w': round(w, 2),
            'h': round(h, 2),
            'area_m2': round(w * h, 1),
            'notes': _str(r.get('notes'), '', 300),
        })

    openings = []
    for o in plan.get('openings') or []:
        if not isinstance(o, dict):
            continue
        length = _num(o.get('length'), 0.9)
        if length <= 0:
            continue
        kind = _str(o.get('kind'), 'door', 20).lower()
        orient = _str(o.get('orientation'), 'horizontal', 20).lower()
        openings.append({
            'kind': kind if kind in OPENING_KINDS else 'door',
            'x': round(max(_num(o.get('x')), 0), 2),
            'y': round(max(_num(o.get('y')), 0), 2),
            'length': round(min(length, 4.0), 2),
            'orientation': 'vertical' if orient.startswith('v') else 'horizontal',
        })

    # The declared footprint is the reference (so out-of-bounds rooms can be flagged);
    # only fall back to the rooms' extents when it is missing.
    width = _num(plan.get('width_m'))
    length_m = _num(plan.get('length_m'))
    if rooms:
        if width <= 0:
            width = max(r['x'] + r['w'] for r in rooms)
        if length_m <= 0:
            length_m = max(r['y'] + r['h'] for r in rooms)

    return {
        'width_m': round(width, 2),
        'length_m': round(length_m, 2),
        'total_area_m2': round(sum(r['area_m2'] for r in rooms), 1),
        'rooms': rooms,
        'openings': openings,
    }


def normalize_furniture(items, rooms):
    room_ids = {r['id'] for r in rooms}
    out = []
    for f in (items or [])[:80]:
        if not isinstance(f, dict):
            continue
        w, h = _num(f.get('w')), _num(f.get('h'))
        if w < 0.1 or h < 0.1:
            continue
        rid = _str(f.get('room_id'), '', 30)
        out.append({
            'room_id': rid if rid in room_ids else '',
            'name': _str(f.get('name'), 'Item', 40),
            'x': round(max(_num(f.get('x')), 0), 2),
            'y': round(max(_num(f.get('y')), 0), 2),
            'w': round(w, 2),
            'h': round(h, 2),
        })
    return out


def validate_plan(plan, tolerance=0.25):
    """Return human-readable geometry warnings (overlaps / out-of-bounds)."""
    warnings = []
    rooms = plan['rooms']
    W, L = plan['width_m'], plan['length_m']

    for r in rooms:
        if r['x'] + r['w'] > W + tolerance or r['y'] + r['h'] > L + tolerance:
            warnings.append(f"{r['name']} extends outside the building outline.")

    for i in range(len(rooms)):
        for j in range(i + 1, len(rooms)):
            a, b = rooms[i], rooms[j]
            ox = min(a['x'] + a['w'], b['x'] + b['w']) - max(a['x'], b['x'])
            oy = min(a['y'] + a['h'], b['y'] + b['h']) - max(a['y'], b['y'])
            if ox > 0.15 and oy > 0.15 and ox * oy > 0.2:
                warnings.append(f"{a['name']} and {b['name']} overlap by about {ox * oy:.1f} m².")
    return warnings[:8]


# ─────────────────────────────────────────────────────────────────────
# Prompts
# ─────────────────────────────────────────────────────────────────────

SYSTEM_PROMPT = (
    "You are an expert architect and space planner. "
    "You always reply with a single valid JSON object and nothing else — no markdown, no commentary."
)

PLAN_SCHEMA_HINT = """
"rooms": [
  {"id": "r1", "name": "Living Room", "type": "living|kitchen|dining|bedroom|bathroom|toilet|hallway|entry|office|storage|laundry|balcony|garage|utility|other",
   "x": 0.0, "y": 0.0, "w": 5.0, "h": 4.0, "notes": "short note"}
],
"openings": [
  {"kind": "door|window|opening", "x": 2.0, "y": 0.0, "length": 0.9, "orientation": "horizontal|vertical"}
]"""

ANALYSIS_PROMPT = f"""Read this floor plan image and convert it into structured data.

COORDINATE SYSTEM
- Units are metres. (0,0) is the top-left corner of the building's outer bounds in the image; x grows to the right, y grows downward.
- Use dimensions written on the plan when present. Otherwise estimate from typical sizes (interior door ≈ 0.9 m, bathroom ≈ 3–5 m²) and set "scale_confidence" to "low".
- Approximate every room as an axis-aligned rectangle. Rooms must not overlap and should share walls where they touch. Round to 0.1 m.
- An opening's (x, y) is its START point; it extends "length" metres along its orientation (horizontal = +x, vertical = +y).
- If the image is NOT a floor plan or is unreadable, return {{"readable": false, "reason": "<one sentence>"}}.

Return ONLY this JSON:
{{
  "readable": true,
  "plan_type": "apartment | house | office | studio | other",
  "overall": {{"width_m": 0.0, "length_m": 0.0, "scale_confidence": "high|medium|low", "scale_source": "where the scale came from"}},
  {PLAN_SCHEMA_HINT},
  "fixed_elements": ["things that probably cannot move: load-bearing walls, plumbing wall, stairs, etc."],
  "observations": ["2-5 short factual observations about the current layout"],
  "issues": ["2-5 weaknesses: poor circulation, dark rooms, wasted space, etc."],
  "summary": "one sentence describing the plan"
}}"""


def build_generation_prompt(analysis, description, style, must_haves, budget, keep_structure):
    current = {
        'overall': analysis.get('overall', {}),
        'rooms': analysis.get('rooms', []),
        'openings': analysis.get('openings', []),
        'fixed_elements': analysis.get('fixed_elements', []),
        'issues': analysis.get('issues', []),
    }
    structure_rule = (
        "KEEP the outer walls, the building footprint and the position of existing wet areas "
        "(kitchen / bathroom plumbing) fixed. You may only move interior partitions."
        if keep_structure else
        "The client allows structural changes: you may remove or move interior walls, "
        "but keep the building footprint unless they ask to extend."
    )
    return f"""A client wants a NEW floor plan. Here is their CURRENT plan (already analysed):

{json.dumps(current, indent=1)}

CLIENT REQUEST
{description}

Style: {style or 'not specified'}
Must-haves: {must_haves or 'none'}
Budget: {budget or 'not specified'}

STRUCTURE RULE
{structure_rule}

GEOMETRY RULES (the plan is drawn from your numbers, so be precise)
- Metres, origin top-left, x right, y down. Every room is an axis-aligned rectangle; round to 0.1 m.
- Rooms must tile the footprint without overlapping and share walls. Nothing may extend outside width_m × length_m.
- Every room needs a door; every bedroom, living room and kitchen needs a window on an exterior wall.
- An opening's (x, y) is its START point and extends "length" metres (horizontal = +x, vertical = +y). Place openings ON a wall line.
- Typical minimums: bedroom ≥ 9 m², bathroom ≥ 3 m², corridor ≥ 0.9 m wide.
- Furniture: x,y is the top-left corner and w,h its footprint, fully inside its room. 3–8 key items per room, no overlaps.

Return ONLY this JSON (keep text fields concise):
{{
  "title": "short name for this layout",
  "concept": "2 short paragraphs: the layout idea and how it answers the request",
  "plan": {{
    "width_m": 0.0, "length_m": 0.0,
    {PLAN_SCHEMA_HINT}
  }},
  "furniture": [{{"room_id": "r1", "name": "Sofa", "x": 0.5, "y": 0.5, "w": 2.1, "h": 0.9}}],
  "changes": [{{"title": "short", "detail": "what changed", "reason": "why it is better"}}],
  "circulation": "how people move through the new layout",
  "structural_notes": ["walls removed/added, plumbing or electrical implications"],
  "estimated_cost_range": "e.g. $12,000 – $18,000 (rough, excludes furniture)",
  "warnings": ["trade-offs or things to verify with a professional"]
}}"""


# ─────────────────────────────────────────────────────────────────────
# Service
# ─────────────────────────────────────────────────────────────────────

class FloorPlanService:

    def __init__(self):
        key = getattr(settings, 'ANTHROPIC_API_KEY', '')
        if not key:
            raise FloorPlanError(
                'ANTHROPIC_API_KEY is not configured on the server. Add it to your .env file and restart the backend.',
                status_code=503,
            )
        self.client = anthropic.Anthropic(api_key=key, timeout=150.0, max_retries=1)
        self.model = getattr(settings, 'ANTHROPIC_MODEL', 'claude-sonnet-5-5')

    # ── low-level call ───────────────────────────────────────────────
    def _call(self, content, max_tokens):
        try:
            msg = self.client.messages.create(
                model=self.model,
                max_tokens=max_tokens,
                system=SYSTEM_PROMPT,
                messages=[{'role': 'user', 'content': content}],
            )
        except anthropic.AuthenticationError:
            raise FloorPlanError('The Anthropic API key was rejected. Check ANTHROPIC_API_KEY.', 503)
        except anthropic.RateLimitError:
            raise FloorPlanError('The AI service is rate-limited right now. Please retry in a minute.', 429)
        except anthropic.APITimeoutError:
            raise FloorPlanError('The AI took too long to respond. Please try again.', 504)
        except anthropic.APIError as e:
            raise FloorPlanError(f'AI service error: {getattr(e, "message", str(e))}', 502)

        text = ''.join(b.text for b in msg.content if getattr(b, 'type', '') == 'text')
        tokens = (msg.usage.input_tokens or 0) + (msg.usage.output_tokens or 0)
        try:
            return _extract_json(text), tokens
        except (ValueError, json.JSONDecodeError):
            raise FloorPlanError('The AI returned an unreadable answer. Please try again.', 502)

    # ── Step 1 ───────────────────────────────────────────────────────
    def analyze(self, image_bytes, media_type):
        content = [
            {'type': 'image', 'source': {
                'type': 'base64', 'media_type': media_type,
                'data': base64.b64encode(image_bytes).decode('ascii'),
            }},
            {'type': 'text', 'text': ANALYSIS_PROMPT},
        ]
        data, tokens = self._call(content, max_tokens=4096)

        if data.get('readable') is False:
            raise FloorPlanError(
                data.get('reason') or 'This does not look like a floor plan. Please upload a clearer plan image.',
                status_code=422,
            )

        overall = data.get('overall') if isinstance(data.get('overall'), dict) else {}
        plan = normalize_plan({
            'width_m': overall.get('width_m'),
            'length_m': overall.get('length_m'),
            'rooms': data.get('rooms'),
            'openings': data.get('openings'),
        })
        if not plan['rooms']:
            raise FloorPlanError(
                'No rooms could be detected. Try a cleaner, higher-contrast image of the plan.', 422)

        analysis = {
            'readable': True,
            'plan_type': _str(data.get('plan_type'), 'other', 30),
            'overall': {
                'width_m': plan['width_m'],
                'length_m': plan['length_m'],
                'total_area_m2': plan['total_area_m2'],
                'scale_confidence': _str(overall.get('scale_confidence'), 'low', 10).lower(),
                'scale_source': _str(overall.get('scale_source'), '', 200),
            },
            'rooms': plan['rooms'],
            'openings': plan['openings'],
            'fixed_elements': _str_list(data.get('fixed_elements')),
            'observations': _str_list(data.get('observations')),
            'issues': _str_list(data.get('issues')),
            'summary': _str(data.get('summary'), '', 400),
            'validation_warnings': validate_plan(plan),
        }
        return analysis, tokens

    # ── Step 2 ───────────────────────────────────────────────────────
    def generate(self, analysis, description, style='', must_haves='', budget_range='', keep_structure=True):
        prompt = build_generation_prompt(analysis, description, style, must_haves, budget_range, keep_structure)
        data, tokens = self._call([{'type': 'text', 'text': prompt}], max_tokens=7000)

        plan = normalize_plan(data.get('plan'))
        if not plan['rooms']:
            raise FloorPlanError('The AI did not return a usable layout. Please try again.', 502)

        changes = []
        for c in (data.get('changes') or [])[:10]:
            if isinstance(c, dict):
                changes.append({
                    'title': _str(c.get('title'), '', 120),
                    'detail': _str(c.get('detail'), '', 500),
                    'reason': _str(c.get('reason'), '', 500),
                })

        result = {
            'title': _str(data.get('title'), 'New floor plan', 120),
            'concept': _str(data.get('concept'), '', 4000),
            'plan': plan,
            'furniture': normalize_furniture(data.get('furniture'), plan['rooms']),
            'changes': changes,
            'circulation': _str(data.get('circulation'), '', 1500),
            'structural_notes': _str_list(data.get('structural_notes')),
            'estimated_cost_range': _str(data.get('estimated_cost_range'), '', 120),
            'warnings': _str_list(data.get('warnings')),
            'validation_warnings': validate_plan(plan),
        }
        return result, tokens
