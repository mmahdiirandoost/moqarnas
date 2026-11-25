"""
The project "board" kept with every 3D design (interior and exterior), Houzz Pro style:

  selections    {lineKey: {status, include, note}}        — approve / decline / order each line, include it or not
  custom_items  [{id, room, name, category, vendor, url, qty, unit, unit_price, note}]
  prices        {catalogueId: unit price}                  — your own prices for catalogue items (exterior designs;
                                                             interiors keep theirs in price_overrides)
  moodboard     {images: [dataURL], notes, palette: [#hex]}
  estimate      {budget, markup_pct, contingency_pct, tax_pct, discount, valid_days, terms,
                 labour: [{id, name, qty, unit, rate}], client: {name, email, phone, address}}

The line items themselves are computed in the browser from the design and its catalogue;
here we only check shapes, sizes and ranges.
"""
import re

from rest_framework import serializers

KEY_RE = re.compile(r'^[A-Za-z0-9_:\-]{1,80}$')
ID_RE = re.compile(r'^[A-Za-z0-9_-]{1,24}$')
HEX_RE = re.compile(r'^#[0-9a-fA-F]{6}$')
IMAGE_PREFIXES = ('data:image/jpeg;base64,', 'data:image/png;base64,', 'data:image/webp;base64,')

STATUSES = ('proposed', 'approved', 'declined', 'ordered', 'installed')
UNITS = ('pc', 'm2', 'm', 'hr', 'day', 'item', 'set')

MAX_SELECTIONS = 2000
MAX_CUSTOM_ITEMS = 300
MAX_LABOUR = 100
MAX_IMAGES = 8
MAX_IMAGE_CHARS = 300_000
MAX_MONEY = 10_000_000


def _err(msg):
    raise serializers.ValidationError(msg)


def _text(value, field, limit, required=False):
    if value is None:
        value = ''
    if not isinstance(value, str):
        _err(f'{field} must be text.')
    value = value.strip()
    if required and not value:
        _err(f'{field} is required.')
    if len(value) > limit:
        _err(f'{field} is too long (max {limit} characters).')
    return value


def _num(value, field, lo, hi, default=0):
    if value is None or value == '':
        return default
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        _err(f'{field} must be a number.')
    if not lo <= value <= hi:
        _err(f'{field} must be between {lo} and {hi}.')
    return round(float(value), 4)


def _dict(value, field):
    if value is None:
        return {}
    if not isinstance(value, dict):
        _err(f'{field} must be an object.')
    return value


def _list(value, field, limit):
    if value is None:
        return []
    if not isinstance(value, list):
        _err(f'{field} must be a list.')
    if len(value) > limit:
        _err(f'{field}: at most {limit} entries.')
    return value


def clean_board(value):
    board = _dict(value, 'board')

    selections = {}
    raw = _dict(board.get('selections'), 'selections')
    if len(raw) > MAX_SELECTIONS:
        _err(f'selections: at most {MAX_SELECTIONS} entries.')
    for key, sel in raw.items():
        if not KEY_RE.match(str(key)):
            _err(f'Invalid selection key "{key}".')
        sel = _dict(sel, f'selection {key}')
        status = sel.get('status') or 'proposed'
        if status not in STATUSES:
            _err(f'Selection status must be one of {", ".join(STATUSES)}.')
        include = sel.get('include', True)
        if not isinstance(include, bool):
            _err('Selection "include" must be true or false.')
        selections[key] = {'status': status, 'include': include, 'note': _text(sel.get('note'), 'Selection note', 500)}

    custom = []
    ids = set()
    for item in _list(board.get('custom_items'), 'custom_items', MAX_CUSTOM_ITEMS):
        item = _dict(item, 'custom item')
        iid = str(item.get('id') or '')
        if not ID_RE.match(iid) or iid in ids:
            _err('Every custom item needs a unique id.')
        ids.add(iid)
        unit = item.get('unit') or 'pc'
        if unit not in UNITS:
            _err(f'Unit must be one of {", ".join(UNITS)}.')
        url = _text(item.get('url'), 'Product link', 500)
        if url and not url.startswith(('http://', 'https://')):
            _err('Product link must start with http:// or https://')
        custom.append({
            'id': iid,
            'room': _text(item.get('room'), 'Room', 24),
            'name': _text(item.get('name'), 'Item name', 120, required=True),
            'category': _text(item.get('category'), 'Category', 60),
            'vendor': _text(item.get('vendor'), 'Vendor', 120),
            'url': url,
            'qty': _num(item.get('qty'), 'Quantity', 0, 100_000, 1),
            'unit': unit,
            'unit_price': _num(item.get('unit_price'), 'Unit price', 0, MAX_MONEY),
            'note': _text(item.get('note'), 'Note', 500),
        })

    mood = _dict(board.get('moodboard'), 'moodboard')
    images = []
    for img in _list(mood.get('images'), 'Mood board images', MAX_IMAGES):
        if not isinstance(img, str) or not img.startswith(IMAGE_PREFIXES):
            _err('Mood board images must be JPEG, PNG or WebP data URLs.')
        if len(img) > MAX_IMAGE_CHARS:
            _err('A mood board image is too large.')
        images.append(img)
    palette = []
    for hexv in _list(mood.get('palette'), 'Palette', 12):
        if not isinstance(hexv, str) or not HEX_RE.match(hexv):
            _err('Palette colours must be #rrggbb.')
        palette.append(hexv.lower())
    moodboard = {'images': images, 'notes': _text(mood.get('notes'), 'Mood board notes', 2000), 'palette': palette}

    est = _dict(board.get('estimate'), 'estimate')
    labour = []
    lids = set()
    for line in _list(est.get('labour'), 'labour', MAX_LABOUR):
        line = _dict(line, 'labour line')
        lid = str(line.get('id') or '')
        if not ID_RE.match(lid) or lid in lids:
            _err('Every labour line needs a unique id.')
        lids.add(lid)
        unit = line.get('unit') or 'hr'
        if unit not in UNITS:
            _err(f'Unit must be one of {", ".join(UNITS)}.')
        labour.append({
            'id': lid,
            'name': _text(line.get('name'), 'Labour description', 120, required=True),
            'qty': _num(line.get('qty'), 'Labour quantity', 0, 100_000, 1),
            'unit': unit,
            'rate': _num(line.get('rate'), 'Labour rate', 0, MAX_MONEY),
        })
    client = _dict(est.get('client'), 'client')
    estimate = {
        'budget': _num(est.get('budget'), 'Budget', 0, MAX_MONEY),
        'markup_pct': _num(est.get('markup_pct'), 'Markup', 0, 300),
        'contingency_pct': _num(est.get('contingency_pct'), 'Contingency', 0, 100),
        'tax_pct': _num(est.get('tax_pct'), 'Tax', 0, 100),
        'discount': _num(est.get('discount'), 'Discount', 0, MAX_MONEY),
        'valid_days': int(_num(est.get('valid_days'), 'Valid for', 1, 365, 30)),
        'terms': _text(est.get('terms'), 'Terms', 4000),
        'labour': labour,
        'client': {
            'name': _text(client.get('name'), 'Client name', 120),
            'email': _text(client.get('email'), 'Client email', 200),
            'phone': _text(client.get('phone'), 'Client phone', 40),
            'address': _text(client.get('address'), 'Client address', 300),
        },
    }
    prices = {}
    raw_prices = _dict(board.get('prices'), 'prices')
    if len(raw_prices) > 1000:
        _err('prices: at most 1000 entries.')
    for key, price in raw_prices.items():
        if not re.match(r'^[a-z0-9_]{1,40}$', str(key)):
            _err(f'Invalid catalogue id "{key}".')
        prices[key] = _num(price, f'Price for {key}', 0, MAX_MONEY)

    return {'selections': selections, 'custom_items': custom, 'moodboard': moodboard, 'estimate': estimate, 'prices': prices}


def clean_brief(value):
    """what the design was created from (AI concept, style, notes) — free-form but small"""
    brief = _dict(value, 'brief')
    out = {}
    for key in ('source', 'style', 'summary', 'idea', 'budget'):
        if key in brief:
            out[key] = _text(brief.get(key), key, 2000)
    palette = []
    for hexv in _list(brief.get('palette'), 'palette', 12):
        if isinstance(hexv, str) and HEX_RE.match(hexv):
            palette.append(hexv.lower())
    if palette:
        out['palette'] = palette
    return out
