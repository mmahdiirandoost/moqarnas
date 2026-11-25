"""
Optional AI reading of a photo of a real room, used to start a 3D interior from it.

Claude vision looks at the photo and answers with a small, fixed vocabulary
(room type, rough size, wall colour, floor kind, furniture kinds). The frontend maps
those words onto its own material and furniture catalogue.
"""
import base64
import binascii
import re

from django.core.files.base import ContentFile

from apps.ai_design.floor_plan_service import prepare_image
from . import interior_schema as ins
from .claude import AIError, client_and_model, call_json

PhotoError = AIError

SYSTEM_PROMPT = (
    'You are an interior designer who estimates room sizes and finishes from photos. '
    'Answer with one JSON object only, no prose.'
)

ANALYSIS_PROMPT = f"""Look at this photo of a room and describe it for a 3D room planner.

Return JSON exactly in this shape:
{{
  "is_room": true,
  "reason": "",
  "room_type": one of {list(ins.ROOM_TYPES)},
  "width_m": number,        // wall-to-wall width you estimate, 2-12
  "length_m": number,       // depth of the room, 2-12
  "height_m": number,       // ceiling height, 2.2-4
  "wall_color": "#rrggbb",  // main wall colour
  "floor": one of {list(ins.FLOOR_KINDS)},
  "furniture": [ {{"kind": one of {list(ins.FURNITURE_KINDS)}, "count": 1}} ],
  "style": "short style name, e.g. Scandinavian",
  "summary": "one sentence about the room"
}}

If the photo is not of an indoor room, return {{"is_room": false, "reason": "..."}}.
List only furniture you can actually see. Use typical sizes if you cannot tell."""

HEX_RE = re.compile(r'^#[0-9a-fA-F]{6}$')


def decode_data_url(data_url):
    """'data:image/jpeg;base64,...' -> ContentFile that prepare_image() can read"""
    try:
        raw = base64.b64decode(data_url.split(',', 1)[1], validate=True)
    except (IndexError, binascii.Error, ValueError):
        raise PhotoError('The photo could not be read. Please choose another image.')
    return ContentFile(raw, name='room-photo')


def _clamp(value, lo, hi, default):
    try:
        n = float(value)
    except (TypeError, ValueError):
        return default
    if n != n:
        return default
    return round(min(hi, max(lo, n)), 2)


def normalize_analysis(data, room_type_hint=None):
    """Coerce the model's JSON into the fixed vocabulary the frontend understands."""
    data = data if isinstance(data, dict) else {}
    room_type = str(data.get('room_type') or '').lower()
    if room_type not in ins.ROOM_TYPES:
        room_type = room_type_hint if room_type_hint in ins.ROOM_TYPES else 'living'
    floor = str(data.get('floor') or '').lower()
    wall = str(data.get('wall_color') or '')

    counts = {}
    for f in data.get('furniture') or []:
        if not isinstance(f, dict):
            continue
        kind = str(f.get('kind') or '').lower()
        if kind not in ins.FURNITURE_KINDS:
            continue
        n = int(_clamp(f.get('count', 1), 1, 8, 1))
        counts[kind] = min(8, counts.get(kind, 0) + n)

    return {
        'room_type': room_type,
        'width_m': _clamp(data.get('width_m'), 2, 12, 4.5),
        'length_m': _clamp(data.get('length_m'), 2, 12, 4),
        'height_m': _clamp(data.get('height_m'), 2.2, 4, 2.7),
        'wall_color': wall.lower() if HEX_RE.match(wall) else '',
        'floor': floor if floor in ins.FLOOR_KINDS else '',
        'furniture': [{'kind': k, 'count': n} for k, n in counts.items()],
        'style': str(data.get('style') or '')[:60],
        'summary': str(data.get('summary') or '')[:300],
    }


class RoomPhotoService:

    def __init__(self):
        self.client, self.model = client_and_model(
            'AI photo analysis is not set up on the server (ANTHROPIC_API_KEY is missing). '
            'Your photo is still kept as a reference.'
        )

    def analyze(self, data_url, room_type_hint=None):
        image_bytes, media_type, _ = prepare_image(decode_data_url(data_url))
        data, tokens = call_json(self.client, self.model, SYSTEM_PROMPT, [
            {'type': 'image', 'source': {
                'type': 'base64', 'media_type': media_type,
                'data': base64.b64encode(image_bytes).decode('ascii'),
            }},
            {'type': 'text', 'text': ANALYSIS_PROMPT},
        ], max_tokens=1200)
        if data.get('is_room') is False:
            raise PhotoError(data.get('reason') or 'This does not look like a photo of a room.', 422)
        return normalize_analysis(data, room_type_hint), tokens


# ── exterior: a photo of the house → house shape and materials ────────
from . import exterior_schema as xs

EXTERIOR_PROMPT = f"""Look at this photo of the outside of a house and describe it for a 3D exterior planner.

Return JSON exactly in this shape:
{{
  "is_house": true,
  "reason": "",
  "floors": 1-3,
  "roof_type": one of {list(xs.ROOF_TYPES)},
  "roof_pitch": degrees 10-45 (use 2 for a flat roof),
  "width_m": number,              // front width of the main house, 6-24
  "depth_m": number,              // estimate if you cannot see it, 6-18
  "garage": one of {list(xs.GARAGE_SIDES)},   // side as seen from the street
  "porch": true/false,
  "chimney": true/false,
  "windows_per_floor": 2-5,       // on the front
  "wall": one of {list(xs.WALL_KINDS)},
  "wall_color": "#rrggbb",
  "roof": one of {list(xs.ROOF_KINDS)},
  "roof_color": "#rrggbb",
  "trim_color": "#rrggbb",
  "summary": "one sentence about the house"
}}

If the photo does not show the outside of a house, return {{"is_house": false, "reason": "..."}}."""


def _choice(value, options, default):
    v = str(value or '').lower()
    return v if v in options else default


def _hex(value):
    v = str(value or '')
    return v.lower() if HEX_RE.match(v) else ''


def normalize_exterior_analysis(data):
    data = data if isinstance(data, dict) else {}
    roof_type = _choice(data.get('roof_type'), xs.ROOF_TYPES, 'gable')
    return {
        'floors': int(_clamp(data.get('floors'), 1, 3, 2)),
        'roof_type': roof_type,
        'roof_pitch': int(_clamp(data.get('roof_pitch'), 10, 45, 30)),
        'width_m': _clamp(data.get('width_m'), 6, 24, 12),
        'depth_m': _clamp(data.get('depth_m'), 6, 18, 9),
        'garage': _choice(data.get('garage'), xs.GARAGE_SIDES, 'none'),
        'porch': bool(data.get('porch')),
        'chimney': bool(data.get('chimney')) and roof_type != 'flat',
        'windows_per_floor': int(_clamp(data.get('windows_per_floor'), 2, 5, 3)),
        'wall': _choice(data.get('wall'), xs.WALL_KINDS, ''),
        'wall_color': _hex(data.get('wall_color')),
        'roof': _choice(data.get('roof'), xs.ROOF_KINDS, ''),
        'roof_color': _hex(data.get('roof_color')),
        'trim_color': _hex(data.get('trim_color')),
        'summary': str(data.get('summary') or '')[:300],
    }


class HousePhotoService:

    def __init__(self):
        self.client, self.model = client_and_model(
            'AI photo reading is not set up on the server (ANTHROPIC_API_KEY is missing). '
            'Your photo is still kept as a reference.'
        )

    def analyze(self, data_url):
        image_bytes, media_type, _ = prepare_image(decode_data_url(data_url))
        data, tokens = call_json(self.client, self.model, 'You are an architect who reads house photos. Answer with one JSON object only.', [
            {'type': 'image', 'source': {'type': 'base64', 'media_type': media_type, 'data': base64.b64encode(image_bytes).decode('ascii')}},
            {'type': 'text', 'text': EXTERIOR_PROMPT},
        ], max_tokens=1000)
        if data.get('is_house') is False:
            raise PhotoError(data.get('reason') or 'This does not look like a photo of the outside of a house.', 422)
        return normalize_exterior_analysis(data), tokens
