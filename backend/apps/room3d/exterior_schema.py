"""
Shared definition of what a saved 3D exterior design may contain.
The material *catalogue* lives in the frontend; here we only validate shape and ranges.
"""
import re

SURFACE_IDS = (
    'walls', 'roof', 'foundation', 'trim', 'door', 'glass', 'garageDoor',
    'porch', 'columns', 'driveway', 'path', 'ground', 'fence', 'chimney',
)

MATERIAL_ID_RE = re.compile(r'^[a-z0-9_]{1,40}$')
TINT_RE = re.compile(r'^#[0-9a-fA-F]{6}$')

ROOF_TYPES = ('gable', 'hip', 'shed', 'flat')
GARAGE_SIDES = ('none', 'left', 'right')
FACINGS = ('N', 'E', 'S', 'W')                 # which way the front of the house faces (sun and shadows)

# what the AI photo reading may answer with (the frontend maps these words to its catalogue)
WALL_KINDS = ('brick', 'stone', 'render', 'siding', 'wood', 'concrete', 'metal')
ROOF_KINDS = ('asphalt', 'wood_shake', 'clay_tile', 'slate', 'metal', 'flat_membrane', 'green')

MAX_THUMBNAIL_CHARS = 120_000
THUMBNAIL_PREFIXES = ('data:image/jpeg;base64,', 'data:image/png;base64,', 'data:image/webp;base64,')
