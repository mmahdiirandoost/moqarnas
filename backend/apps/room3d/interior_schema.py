"""
Shared definition of what a saved 3D interior design may contain.
The material and furniture *catalogues* live in the frontend; here we only validate shape and ranges.

A design is a home made of 1..MAX_ROOMS rooms. Each room has its own size, openings,
the material assigned to every interior surface, the furniture placed in it, an optional
reference photo, and its position on the home floor plan. Connections are doors between
two rooms that share a wall on the plan.
"""
import re

ROOM_TYPES = ('living', 'bedroom', 'kitchen', 'bathroom', 'dining', 'office', 'kids', 'hallway', 'utility')

SURFACE_IDS = ('floor', 'walls', 'accentWall', 'ceiling', 'skirting', 'door', 'windows', 'backsplash')

WALLS = ('front', 'back', 'left', 'right')
DOOR_WALLS = WALLS + ('none',)          # 'none': the room is only reached through connected rooms

ID_RE = re.compile(r'^[a-z0-9_]{1,40}$')            # material / furniture catalogue ids
UID_RE = re.compile(r'^[A-Za-z0-9_-]{1,24}$')       # room ids and placed-item ids
TINT_RE = re.compile(r'^#[0-9a-fA-F]{6}$')

MAX_ROOMS = 16
MAX_CONNECTIONS = 40
PLAN_LIMIT = 200                       # metres — room positions on the home plan
MAX_ITEMS_PER_ROOM = 80
MAX_PRICE = 1_000_000

# photos are downscaled in the browser (max 1024 px JPEG) before they are sent
MAX_PHOTO_CHARS = 350_000
PHOTO_PREFIXES = ('data:image/jpeg;base64,', 'data:image/png;base64,', 'data:image/webp;base64,')

# what the AI photo analysis may answer with (the frontend maps these to its catalogue)
FLOOR_KINDS = ('wood_light', 'wood_dark', 'tile_light', 'tile_dark', 'stone', 'carpet', 'concrete', 'vinyl')
FURNITURE_KINDS = (
    'sofa', 'corner_sofa', 'armchair', 'coffee_table', 'side_table', 'tv_unit', 'tv', 'bookshelf', 'floor_lamp',
    'rug', 'plant', 'pendant_light', 'dining_table', 'dining_chair', 'sideboard', 'bed_double', 'bed_single',
    'bunk_bed', 'nightstand', 'wardrobe', 'dresser', 'desk', 'office_chair', 'kitchen_cabinet', 'wall_cabinet',
    'kitchen_sink', 'cooker', 'fridge', 'kitchen_island', 'bar_stool', 'bathtub', 'shower', 'toilet', 'vanity',
    'mirror', 'radiator', 'console_table', 'shoe_cabinet', 'toy_storage',
)
