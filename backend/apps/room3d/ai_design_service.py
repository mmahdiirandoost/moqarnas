"""
AI → 3D design: Claude turns a client brief into a complete, editable 3D design that only uses
real catalogue items (so every finish and piece of furniture has a price).

The browser sends its catalogue (ids, names, where each material may be used, units, prices);
the answer is checked against it here, so a made-up id can never reach a saved design.

  interior → {name, style, summary, palette, rooms: [{name, type, width, length, height,
              materials: {surface: {material, tint}}, furniture: [{item, count}]}]}
  exterior → {name, style, summary, palette, params: {...house...}, materials: {surface: {material, tint}}}
"""
import re

from rest_framework import serializers

from . import interior_schema as ins
from . import exterior_schema as xs
from .claude import AIError, client_and_model, call_json

HEX_RE = re.compile(r'^#[0-9a-fA-F]{6}$')
MAX_AI_ROOMS = 12

SYSTEM_PROMPT = (
    'You are a senior residential designer working in a 3D design tool. You only specify products '
    'that exist in the catalogue you are given, by their exact id. Answer with one JSON object only.'
)


# ── request validation ────────────────────────────────────────────────

class CatalogMaterialSerializer(serializers.Serializer):
    id = serializers.RegexField(ins.ID_RE)
    name = serializers.CharField(max_length=80)
    uses = serializers.ListField(child=serializers.CharField(max_length=30), max_length=20)
    unit = serializers.CharField(max_length=10, required=False, default='m2')
    price = serializers.FloatField(min_value=0, max_value=1_000_000)
    tintable = serializers.BooleanField(required=False, default=False)


class CatalogFurnitureSerializer(serializers.Serializer):
    id = serializers.RegexField(ins.ID_RE)
    name = serializers.CharField(max_length=80)
    category = serializers.CharField(max_length=30)
    price = serializers.FloatField(min_value=0, max_value=1_000_000)
    rooms = serializers.ListField(child=serializers.CharField(max_length=20), max_length=12, required=False, default=list)


class AIDesignRequestSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=('interior', 'exterior'))
    idea = serializers.CharField(max_length=3000)
    style = serializers.CharField(max_length=100, required=False, allow_blank=True, default='')
    colors = serializers.CharField(max_length=200, required=False, allow_blank=True, default='')
    budget = serializers.CharField(max_length=100, required=False, allow_blank=True, default='')
    rooms = serializers.ListField(child=serializers.ChoiceField(choices=ins.ROOM_TYPES), max_length=MAX_AI_ROOMS, required=False, default=list)
    materials = CatalogMaterialSerializer(many=True)
    furniture = CatalogFurnitureSerializer(many=True, required=False, default=list)

    def validate_materials(self, value):
        if not value or len(value) > 400:
            raise serializers.ValidationError('Send between 1 and 400 catalogue materials.')
        return value

    def validate_furniture(self, value):
        if len(value) > 400:
            raise serializers.ValidationError('At most 400 catalogue items.')
        return value


# ── prompt ────────────────────────────────────────────────────────────

def _catalog_text(materials, furniture):
    lines = ['MATERIALS (id | name | allowed surfaces | price per unit | paintable):']
    for m in materials:
        lines.append(f"{m['id']} | {m['name']} | {','.join(m['uses'])} | ${m['price']:g}/{m['unit']} | {'yes' if m['tintable'] else 'no'}")
    if furniture:
        lines.append('')
        lines.append('FURNITURE (id | name | category | price | suits rooms):')
        for f in furniture:
            lines.append(f"{f['id']} | {f['name']} | {f['category']} | ${f['price']:g} | {','.join(f['rooms'])}")
    return '\n'.join(lines)


def build_prompt(req):
    brief = (
        f"CLIENT BRIEF: {req['idea']}\n"
        f"Style: {req['style'] or 'designer to choose'}\n"
        f"Colours: {req['colors'] or 'designer to choose'}\n"
        f"Budget: {req['budget'] or 'not given'}\n"
    )
    catalog = _catalog_text(req['materials'], req['furniture'])
    if req['kind'] == 'interior':
        rooms = ', '.join(req['rooms']) if req['rooms'] else 'choose sensible rooms for the brief (1-6 rooms)'
        return f"""{brief}Rooms to design: {rooms}

{catalog}

Design every room. Interior surfaces: {', '.join(ins.SURFACE_IDS)} ("accentWall" is the feature wall,
"backsplash" exists only in kitchens and bathrooms, bathrooms have no skirting).
Use only material ids whose allowed surfaces include that surface. "tint" is a #rrggbb paint colour, only for paintable materials, otherwise "".
Room types: {', '.join(ins.ROOM_TYPES)}. Sizes in metres (width 2-12, length 2-12, height 2.2-4).
Furniture must fit the room comfortably; give counts (e.g. 6 dining chairs).

Return JSON exactly like:
{{"name": "short design name", "style": "style name", "summary": "2-3 sentences for the client",
  "palette": ["#rrggbb", "#rrggbb", "#rrggbb", "#rrggbb"],
  "rooms": [{{"name": "Living room", "type": "living", "width": 5.5, "length": 4.5, "height": 2.7,
             "materials": {{"floor": {{"material": "oak_plank", "tint": ""}}, "walls": {{"material": "paint_matte", "tint": "#efe6d8"}}}},
             "furniture": [{{"item": "sofa_3", "count": 1}}]}}]}}"""
    return f"""{brief}
{catalog}

Design the outside of the house. Exterior surfaces: {', '.join(xs.SURFACE_IDS)}.
Use only material ids whose allowed surfaces include that surface; "tint" only for paintable materials.
House parameters: width 6-24 m, depth 6-18 m, floors 1-3, floorHeight 2.8-3.8, roofType one of {list(xs.ROOF_TYPES)},
roofPitch 10-45, overhang 0-1.2, garage one of {list(xs.GARAGE_SIDES)}, porch true/false, chimney true/false,
windowsPerFloor 2-5, fence true/false, landscaping true/false.

Return JSON exactly like:
{{"name": "short design name", "style": "style name", "summary": "2-3 sentences for the client",
  "palette": ["#rrggbb", "#rrggbb", "#rrggbb", "#rrggbb"],
  "params": {{"width": 12, "depth": 9, "floors": 2, "floorHeight": 3.0, "roofType": "gable", "roofPitch": 30,
             "overhang": 0.5, "garage": "left", "porch": true, "chimney": false, "windowsPerFloor": 3, "fence": true, "landscaping": true}},
  "materials": {{"walls": {{"material": "brick_red", "tint": ""}}}}}}"""


# ── answer validation ─────────────────────────────────────────────────

def _clamp(value, lo, hi, default):
    try:
        n = float(value)
    except (TypeError, ValueError):
        return default
    if n != n:
        return default
    return round(min(hi, max(lo, n)), 2)


def _materials(raw, surfaces, by_id):
    out = {}
    for surface, spec in (raw or {}).items() if isinstance(raw, dict) else []:
        if surface not in surfaces or not isinstance(spec, dict):
            continue
        mat = by_id.get(str(spec.get('material') or ''))
        if not mat or surface not in mat['uses']:
            continue
        tint = str(spec.get('tint') or '')
        out[surface] = {'material': mat['id'], 'tint': tint.lower() if mat['tintable'] and HEX_RE.match(tint) else ''}
    return out


def _common(data):
    palette = [str(c).lower() for c in (data.get('palette') or []) if isinstance(c, str) and HEX_RE.match(c)][:8]
    return {
        'name': str(data.get('name') or 'AI design')[:120],
        'style': str(data.get('style') or '')[:80],
        'summary': str(data.get('summary') or '')[:1200],
        'palette': palette,
    }


def normalize_interior(data, req):
    mats = {m['id']: m for m in req['materials']}
    furn = {f['id']: f for f in req['furniture']}
    rooms = []
    for r in (data.get('rooms') or [])[:MAX_AI_ROOMS]:
        if not isinstance(r, dict):
            continue
        rtype = str(r.get('type') or '').lower()
        if rtype not in ins.ROOM_TYPES:
            continue
        furniture = []
        for f in r.get('furniture') or []:
            if isinstance(f, dict) and str(f.get('item')) in furn:
                furniture.append({'item': str(f['item']), 'count': int(_clamp(f.get('count', 1), 1, 12, 1))})
        rooms.append({
            'name': str(r.get('name') or rtype.title())[:60],
            'type': rtype,
            'width': _clamp(r.get('width'), 2, 12, 4.5),
            'length': _clamp(r.get('length'), 2, 12, 4),
            'height': _clamp(r.get('height'), 2.2, 4, 2.7),
            'materials': _materials(r.get('materials'), ins.SURFACE_IDS, mats),
            'furniture': furniture,
        })
    if not rooms:
        raise AIError('The AI did not return any usable rooms. Please try again with a little more detail.', 502)
    return {**_common(data), 'rooms': rooms}


def normalize_exterior(data, req):
    from .serializers import ExteriorParamsSerializer   # avoids an import cycle
    raw = data.get('params') if isinstance(data.get('params'), dict) else {}
    defaults = ExteriorParamsSerializer(data={})
    defaults.is_valid(raise_exception=True)
    params = dict(defaults.validated_data)
    for key, value in raw.items():                       # keep each value only if it is valid on its own
        if key not in params or key == 'timeOfDay':
            continue
        one = ExteriorParamsSerializer(data={key: value})
        if one.is_valid():
            params[key] = one.validated_data[key]
    mats = {m['id']: m for m in req['materials']}
    return {**_common(data), 'params': params, 'materials': _materials(data.get('materials'), xs.SURFACE_IDS, mats)}


class AIDesignService:

    def __init__(self):
        self.client, self.model = client_and_model(
            'AI design is not set up on the server (ANTHROPIC_API_KEY is missing). Add it to your .env file and restart the backend.'
        )

    def design(self, req):
        data, tokens = call_json(self.client, self.model, SYSTEM_PROMPT,
                                 [{'type': 'text', 'text': build_prompt(req)}], max_tokens=6000)
        result = normalize_interior(data, req) if req['kind'] == 'interior' else normalize_exterior(data, req)
        return result, tokens

