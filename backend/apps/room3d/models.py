from django.db import models
from apps.users.models import User
from apps.projects.models import Project


class FurnitureItem(models.Model):
    """Catalogue of selectable design items."""

    class Category(models.TextChoices):
        SOFA = 'sofa', 'Sofa / Seating'
        BED = 'bed', 'Bed'
        TABLE = 'table', 'Table / Desk'
        CHAIR = 'chair', 'Chair'
        STORAGE = 'storage', 'Storage / Wardrobe'
        LIGHTING = 'lighting', 'Lighting'
        RUG = 'rug', 'Rug'
        PLANT = 'plant', 'Plants / Decor'
        BATHTUB = 'bathtub', 'Bathtub'
        SHOWER = 'shower', 'Shower'
        SINK = 'sink', 'Sink / Basin'
        TOILET = 'toilet', 'Toilet'
        KITCHEN_UNIT = 'kitchen_unit', 'Kitchen Unit'
        APPLIANCE = 'appliance', 'Appliance'
        FLOORING = 'flooring', 'Flooring'
        WALL = 'wall', 'Wall Finish'
        WINDOW = 'window', 'Window / Curtain'
        OTHER = 'other', 'Other'

    class Style(models.TextChoices):
        MODERN = 'modern', 'Modern'
        TRADITIONAL = 'traditional', 'Traditional'
        MINIMALIST = 'minimalist', 'Minimalist'
        INDUSTRIAL = 'industrial', 'Industrial'
        SCANDINAVIAN = 'scandinavian', 'Scandinavian'
        BOHEMIAN = 'bohemian', 'Bohemian'
        MID_CENTURY = 'mid_century', 'Mid-Century Modern'
        JAPANDI = 'japandi', 'Japandi'

    name = models.CharField(max_length=200)
    category = models.CharField(max_length=30, choices=Category.choices)
    style = models.CharField(max_length=30, choices=Style.choices, blank=True)
    description = models.TextField(blank=True)
    color = models.CharField(max_length=100, blank=True, help_text='Primary color name, e.g. "warm walnut"')
    material = models.CharField(max_length=200, blank=True, help_text='e.g. "solid oak, fabric upholstery"')
    brand = models.CharField(max_length=100, blank=True)

    # 3D representation hints
    width_cm = models.DecimalField(max_digits=8, decimal_places=1, null=True, blank=True)
    depth_cm = models.DecimalField(max_digits=8, decimal_places=1, null=True, blank=True)
    height_cm = models.DecimalField(max_digits=8, decimal_places=1, null=True, blank=True)

    # Three.js geometry type for fallback render
    geometry_type = models.CharField(
        max_length=50, default='box',
        help_text='box | cylinder | sphere | plane — used for Three.js fallback'
    )
    color_hex = models.CharField(max_length=7, default='#8B7355', help_text='Three.js mesh color')

    price_estimate = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    image_url = models.URLField(blank=True)
    thumbnail_url = models.URLField(blank=True)

    is_active = models.BooleanField(default=True)
    sort_order = models.IntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'furniture_items'
        ordering = ['category', 'sort_order', 'name']

    def __str__(self):
        return f'{self.name} ({self.category})'


class RoomDesign3D(models.Model):
    """A user's saved 3D room layout — floor plan + placed items."""

    class Status(models.TextChoices):
        DRAFT = 'draft', 'Draft'
        RENDERED = 'rendered', 'AI Rendered'
        SAVED = 'saved', 'Saved to Project'

    class RoomShape(models.TextChoices):
        RECTANGULAR = 'rectangular', 'Rectangular'
        L_SHAPE = 'l_shape', 'L-Shape'
        SQUARE = 'square', 'Square'
        OPEN_PLAN = 'open_plan', 'Open Plan'

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='room_designs_3d')
    project = models.ForeignKey(
        Project, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='room_designs_3d'
    )

    name = models.CharField(max_length=200, default='My Room Design')
    room_type = models.CharField(max_length=50, blank=True)
    room_shape = models.CharField(max_length=20, choices=RoomShape.choices, default=RoomShape.RECTANGULAR)

    # Room dimensions (metres)
    room_width_m = models.DecimalField(max_digits=6, decimal_places=2, default=4.0)
    room_length_m = models.DecimalField(max_digits=6, decimal_places=2, default=5.0)
    room_height_m = models.DecimalField(max_digits=6, decimal_places=2, default=2.7)

    # Wall / floor style
    wall_color = models.CharField(max_length=7, default='#F5F0EB', help_text='Hex color')
    floor_color = models.CharField(max_length=7, default='#C4A882', help_text='Hex color')
    floor_material = models.CharField(max_length=100, default='Hardwood')

    # The full layout state (JSON): list of placed items with positions/rotations
    layout_json = models.JSONField(
        default=list,
        help_text='[{item_id, x, y, z, rotation_y, scale, label}, ...]'
    )

    # Free-text style description used to build AI prompt
    style_description = models.TextField(blank=True)
    lighting_mood = models.CharField(max_length=100, blank=True, help_text='e.g. "warm evening, candles"')

    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT)

    # AI output
    ai_image_prompt = models.TextField(blank=True)
    ai_description = models.TextField(blank=True)
    rendered_image_url = models.URLField(blank=True)
    render_engine = models.CharField(max_length=50, blank=True, help_text='dalle3 | sd | midjourney')
    tokens_used = models.IntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'room_designs_3d'
        ordering = ['-updated_at']

    def __str__(self):
        return f'{self.name} by {self.user.full_name}'


class RoomDesignItem(models.Model):
    """One furniture item placed inside a RoomDesign3D."""

    design = models.ForeignKey(RoomDesign3D, on_delete=models.CASCADE, related_name='placed_items')
    furniture = models.ForeignKey(FurnitureItem, on_delete=models.CASCADE)

    # 3D position (in metres, origin = bottom-left corner of room)
    pos_x = models.DecimalField(max_digits=6, decimal_places=3, default=1.0)
    pos_y = models.DecimalField(max_digits=6, decimal_places=3, default=0.0)
    pos_z = models.DecimalField(max_digits=6, decimal_places=3, default=1.0)
    rotation_y = models.DecimalField(max_digits=6, decimal_places=3, default=0.0, help_text='Radians around Y axis')

    scale = models.DecimalField(max_digits=4, decimal_places=2, default=1.0)

    # Optional override label shown in 3D scene
    custom_label = models.CharField(max_length=100, blank=True)
    custom_color_hex = models.CharField(max_length=7, blank=True)

    added_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'room_design_items'
        ordering = ['added_at']


class ExteriorDesign3D(models.Model):
    """A saved 3D exterior: house parameters + the material assigned to every surface."""

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='exterior_designs_3d')
    project = models.ForeignKey(
        Project, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='exterior_designs_3d',
    )
    name = models.CharField(max_length=200, default='My exterior')

    # {width, depth, floors, roofType, ...}  — validated by ExteriorParamsSerializer
    params = models.JSONField(default=dict)
    # {surfaceId: {material: 'brick_red', tint: '#aabbcc' | ''}}
    materials = models.JSONField(default=dict)
    # optional photo of the real house (downscaled JPEG data URL) — reference overlay and AI reading
    photo = models.TextField(blank=True)
    # small preview image (data URL) captured from the 3D canvas
    thumbnail = models.TextField(blank=True)

    # Houzz-style project board: selections, custom items, mood board, estimate settings (board_schema.py)
    board = models.JSONField(default=dict, blank=True)
    # what the design was created from, e.g. an AI concept {source, style, summary, palette}
    brief = models.JSONField(default=dict, blank=True)
    # public client proposal: a secret link token, and the client's answer {status, name, comment, at, total}
    share_token = models.CharField(max_length=48, unique=True, null=True, blank=True)
    approval = models.JSONField(default=dict, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'exterior_designs_3d'
        ordering = ['-updated_at']

    def __str__(self):
        return f'{self.name} (exterior #{self.pk})'


class InteriorDesign3D(models.Model):
    """A saved 3D interior: one or more rooms, each with materials, furniture and an optional photo."""

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='interior_designs_3d')
    project = models.ForeignKey(
        Project, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='interior_designs_3d',
    )
    name = models.CharField(max_length=200, default='My interior')

    # [{id, name, type, params, materials, furniture, photo, plan}] — validated by InteriorRoomSerializer
    rooms = models.JSONField(default=list)
    # {materialOrFurnitureId: unit price} — the user's own prices, override the catalogue list
    price_overrides = models.JSONField(default=dict, blank=True)
    # [{id, a, b, offset}] — a door between rooms a and b on the wall they share on the plan
    connections = models.JSONField(default=list, blank=True)
    # small preview image (data URL) captured from the 3D canvas
    thumbnail = models.TextField(blank=True)

    # Houzz-style project board: selections, custom items, mood board, estimate settings (board_schema.py)
    board = models.JSONField(default=dict, blank=True)
    # what the design was created from, e.g. an AI concept {source, style, summary, palette}
    brief = models.JSONField(default=dict, blank=True)
    # public client proposal: a secret link token, and the client's answer {status, name, comment, at, total}
    share_token = models.CharField(max_length=48, unique=True, null=True, blank=True)
    approval = models.JSONField(default=dict, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'interior_designs_3d'
        ordering = ['-updated_at']

    def __str__(self):
        return f'{self.name} (interior #{self.pk})'
