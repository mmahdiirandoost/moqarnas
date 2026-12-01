from rest_framework import serializers
from .models import FurnitureItem, RoomDesign3D, RoomDesignItem
from . import redesign_service


class FurnitureItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = FurnitureItem
        fields = [
            'id', 'name', 'category', 'style', 'description',
            'color', 'material', 'brand',
            'width_cm', 'depth_cm', 'height_cm',
            'geometry_type', 'color_hex',
            'price_estimate', 'image_url', 'thumbnail_url',
            'sort_order',
        ]


class RoomDesignItemSerializer(serializers.ModelSerializer):
    furniture = FurnitureItemSerializer(read_only=True)
    furniture_id = serializers.PrimaryKeyRelatedField(
        queryset=FurnitureItem.objects.all(), source='furniture', write_only=True
    )

    class Meta:
        model = RoomDesignItem
        fields = [
            'id', 'furniture', 'furniture_id',
            'pos_x', 'pos_y', 'pos_z', 'rotation_y', 'scale',
            'custom_label', 'custom_color_hex', 'added_at',
        ]
        read_only_fields = ['id', 'added_at']


class RoomDesign3DSerializer(serializers.ModelSerializer):
    placed_items = RoomDesignItemSerializer(many=True, read_only=True)
    item_count = serializers.SerializerMethodField()

    class Meta:
        model = RoomDesign3D
        fields = [
            'id', 'user', 'project', 'name', 'room_type', 'room_shape',
            'room_width_m', 'room_length_m', 'room_height_m',
            'wall_color', 'floor_color', 'floor_material',
            'layout_json', 'style_description', 'lighting_mood',
            'status',
            'ai_image_prompt', 'ai_description', 'rendered_image_url',
            'render_engine', 'tokens_used',
            'placed_items', 'item_count',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'user', 'status', 'ai_image_prompt', 'ai_description',
            'rendered_image_url', 'tokens_used', 'created_at', 'updated_at',
        ]

    def get_item_count(self, obj):
        return obj.placed_items.count()

    def create(self, validated_data):
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)


class RoomDesign3DCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = RoomDesign3D
        fields = [
            'project', 'name', 'room_type', 'room_shape',
            'room_width_m', 'room_length_m', 'room_height_m',
            'wall_color', 'floor_color', 'floor_material',
            'style_description', 'lighting_mood',
        ]

    def create(self, validated_data):
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)


# ── 3D exterior designer ──────────────────────────────────────────────
from .models import ExteriorDesign3D
from . import exterior_schema as xs
from . import board_schema as bs
from . import interior_schema as ins


class BoardFieldsMixin:
    """board / brief validation and the read-only proposal fields shared by interior and exterior designs"""

    def validate_board(self, value):
        return bs.clean_board(value)

    def validate_brief(self, value):
        return bs.clean_brief(value)


BOARD_FIELDS = ['board', 'brief', 'share_token', 'approval']
BOARD_READ_ONLY = ['share_token', 'approval']


def approval_status(obj):
    return (obj.approval or {}).get('status', '')


class ExteriorParamsSerializer(serializers.Serializer):
    """Parametric house. Out-of-range values are rejected; missing ones get defaults."""
    width = serializers.FloatField(min_value=6, max_value=24, default=12)
    depth = serializers.FloatField(min_value=6, max_value=18, default=9)
    floors = serializers.IntegerField(min_value=1, max_value=3, default=2)
    floorHeight = serializers.FloatField(min_value=2.8, max_value=3.8, default=3.0)
    roofType = serializers.ChoiceField(choices=xs.ROOF_TYPES, default='gable')
    roofPitch = serializers.IntegerField(min_value=10, max_value=45, default=30)
    overhang = serializers.FloatField(min_value=0, max_value=1.2, default=0.5)
    garage = serializers.ChoiceField(choices=xs.GARAGE_SIDES, default='left')
    porch = serializers.BooleanField(default=True)
    chimney = serializers.BooleanField(default=True)
    windowsPerFloor = serializers.IntegerField(min_value=2, max_value=5, default=3)
    fence = serializers.BooleanField(default=True)
    landscaping = serializers.BooleanField(default=True)
    timeOfDay = serializers.FloatField(min_value=6, max_value=20, default=14)
    facing = serializers.ChoiceField(choices=xs.FACINGS, default='S')


class ExteriorDesignSerializer(BoardFieldsMixin, serializers.ModelSerializer):
    params = ExteriorParamsSerializer(required=False)

    class Meta:
        model = ExteriorDesign3D
        fields = ['id', 'name', 'project', 'params', 'materials', 'photo', 'thumbnail', *BOARD_FIELDS, 'created_at', 'updated_at']
        read_only_fields = ['id', *BOARD_READ_ONLY, 'created_at', 'updated_at']

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Please give the design a name.')
        return value[:200]

    def validate_project(self, project):
        if project is not None and project.client_id != self.context['request'].user.id:
            raise serializers.ValidationError('You can only link your own projects.')
        return project

    def validate_materials(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError('materials must be an object {surface: {material, tint}}.')
        clean = {}
        for surface, spec in value.items():
            if surface not in xs.SURFACE_IDS:
                raise serializers.ValidationError(f'Unknown surface "{surface}".')
            if not isinstance(spec, dict):
                raise serializers.ValidationError(f'Surface "{surface}" must be an object.')
            material = spec.get('material', '')
            tint = spec.get('tint', '') or ''
            if not isinstance(material, str) or not xs.MATERIAL_ID_RE.match(material):
                raise serializers.ValidationError(f'Invalid material id for "{surface}".')
            if not isinstance(tint, str) or (tint and not xs.TINT_RE.match(tint)):
                raise serializers.ValidationError(f'Invalid tint for "{surface}" (use #rrggbb).')
            clean[surface] = {'material': material, 'tint': tint.lower()}
        return clean

    def validate_photo(self, value):
        if not value:
            return ''
        if not value.startswith(ins.PHOTO_PREFIXES):
            raise serializers.ValidationError('The house photo must be a JPEG, PNG or WebP data URL.')
        if len(value) > ins.MAX_PHOTO_CHARS:
            raise serializers.ValidationError('The house photo is too large.')
        return value

    def validate_thumbnail(self, value):
        if not value:
            return ''
        if not value.startswith(xs.THUMBNAIL_PREFIXES):
            raise serializers.ValidationError('Thumbnail must be a JPEG, PNG or WebP data URL.')
        if len(value) > xs.MAX_THUMBNAIL_CHARS:
            raise serializers.ValidationError('Thumbnail is too large.')
        return value

    def validate(self, attrs):
        if 'params' in attrs:
            attrs['params'] = dict(attrs['params'])
        elif self.instance is None:
            # a brand-new design with no params at all still gets the full default house
            defaults = ExteriorParamsSerializer(data={})
            defaults.is_valid(raise_exception=True)
            attrs['params'] = dict(defaults.validated_data)
        return attrs


class ExteriorDesignListSerializer(serializers.ModelSerializer):
    approval_status = serializers.SerializerMethodField()

    class Meta:
        model = ExteriorDesign3D
        fields = ['id', 'name', 'thumbnail', 'approval_status', 'created_at', 'updated_at']
        read_only_fields = fields

    def get_approval_status(self, obj):
        return approval_status(obj)


# ── 3D interior designer ──────────────────────────────────────────────
from .models import InteriorDesign3D
from . import interior_schema as ins


class InteriorRoomParamsSerializer(serializers.Serializer):
    """Size and openings of one room. Out-of-range values are rejected; missing ones get defaults."""
    width = serializers.FloatField(min_value=2, max_value=12, default=5)
    length = serializers.FloatField(min_value=2, max_value=12, default=4.5)
    height = serializers.FloatField(min_value=2.2, max_value=4, default=2.7)
    doorWall = serializers.ChoiceField(choices=ins.DOOR_WALLS, default='front')
    doorPos = serializers.FloatField(min_value=-1, max_value=1, default=0.5)
    windowsFront = serializers.IntegerField(min_value=0, max_value=3, default=0)
    windowsBack = serializers.IntegerField(min_value=0, max_value=3, default=2)
    windowsLeft = serializers.IntegerField(min_value=0, max_value=3, default=0)
    windowsRight = serializers.IntegerField(min_value=0, max_value=3, default=0)
    windowWidth = serializers.FloatField(min_value=0.6, max_value=2.4, default=1.2)
    lightsOn = serializers.BooleanField(default=True)
    timeOfDay = serializers.FloatField(min_value=6, max_value=21, default=14)


class InteriorFurnitureSerializer(serializers.Serializer):
    """One piece of furniture placed in a room (x/z in metres from the room centre, rot in degrees)."""
    uid = serializers.RegexField(ins.UID_RE)
    item = serializers.RegexField(ins.ID_RE)
    x = serializers.FloatField(min_value=-20, max_value=20)
    z = serializers.FloatField(min_value=-20, max_value=20)
    rot = serializers.FloatField(min_value=-360, max_value=360, default=0)
    tint = serializers.CharField(allow_blank=True, required=False, default='')

    def validate_tint(self, value):
        if value and not ins.TINT_RE.match(value):
            raise serializers.ValidationError('Use a #rrggbb colour.')
        return value.lower()


def clean_materials(value, surface_ids):
    """{surface: {material, tint}} -> normalised copy, or ValidationError"""
    if not isinstance(value, dict):
        raise serializers.ValidationError('materials must be an object {surface: {material, tint}}.')
    clean = {}
    for surface, spec in value.items():
        if surface not in surface_ids:
            raise serializers.ValidationError(f'Unknown surface "{surface}".')
        if not isinstance(spec, dict):
            raise serializers.ValidationError(f'Surface "{surface}" must be an object.')
        material = spec.get('material', '')
        tint = spec.get('tint', '') or ''
        if not isinstance(material, str) or not xs.MATERIAL_ID_RE.match(material):
            raise serializers.ValidationError(f'Invalid material id for "{surface}".')
        if not isinstance(tint, str) or (tint and not xs.TINT_RE.match(tint)):
            raise serializers.ValidationError(f'Invalid tint for "{surface}" (use #rrggbb).')
        clean[surface] = {'material': material, 'tint': tint.lower()}
    return clean


class InteriorPlanSerializer(serializers.Serializer):
    """where the room sits on the home floor plan: its inside back-left corner, in metres"""
    x = serializers.FloatField(min_value=-ins.PLAN_LIMIT, max_value=ins.PLAN_LIMIT, default=0)
    z = serializers.FloatField(min_value=-ins.PLAN_LIMIT, max_value=ins.PLAN_LIMIT, default=0)


class InteriorRoomSerializer(serializers.Serializer):
    id = serializers.RegexField(ins.UID_RE)
    name = serializers.CharField(max_length=60)
    type = serializers.ChoiceField(choices=ins.ROOM_TYPES)
    params = InteriorRoomParamsSerializer(required=False)
    materials = serializers.JSONField(required=False, default=dict)
    furniture = InteriorFurnitureSerializer(many=True, required=False, default=list)
    photo = serializers.CharField(allow_blank=True, required=False, default='', trim_whitespace=False)
    plan = InteriorPlanSerializer(required=False)

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Every room needs a name.')
        return value

    def validate_materials(self, value):
        return clean_materials(value, ins.SURFACE_IDS)

    def validate_furniture(self, value):
        if len(value) > ins.MAX_ITEMS_PER_ROOM:
            raise serializers.ValidationError(f'At most {ins.MAX_ITEMS_PER_ROOM} items per room.')
        uids = [f['uid'] for f in value]
        if len(set(uids)) != len(uids):
            raise serializers.ValidationError('Placed items must have unique ids.')
        return [dict(f) for f in value]

    def validate_photo(self, value):
        if not value:
            return ''
        if not value.startswith(ins.PHOTO_PREFIXES):
            raise serializers.ValidationError('The room photo must be a JPEG, PNG or WebP data URL.')
        if len(value) > ins.MAX_PHOTO_CHARS:
            raise serializers.ValidationError('The room photo is too large.')
        return value

    def validate(self, attrs):
        if 'params' in attrs:
            attrs['params'] = dict(attrs['params'])
        else:
            defaults = InteriorRoomParamsSerializer(data={})
            defaults.is_valid(raise_exception=True)
            attrs['params'] = dict(defaults.validated_data)
        attrs['plan'] = dict(attrs['plan']) if 'plan' in attrs else {'x': 0.0, 'z': 0.0}
        return attrs


class InteriorConnectionSerializer(serializers.Serializer):
    """a door between two rooms that share a wall on the plan; offset slides it along that wall (-1..1)"""
    id = serializers.RegexField(ins.UID_RE)
    a = serializers.RegexField(ins.UID_RE)
    b = serializers.RegexField(ins.UID_RE)
    offset = serializers.FloatField(min_value=-1, max_value=1, default=0)
    kind = serializers.ChoiceField(choices=('door', 'opening'), default='door')


class InteriorDesignSerializer(BoardFieldsMixin, serializers.ModelSerializer):
    rooms = InteriorRoomSerializer(many=True, required=False)
    connections = InteriorConnectionSerializer(many=True, required=False)

    class Meta:
        model = InteriorDesign3D
        fields = ['id', 'name', 'project', 'rooms', 'connections', 'price_overrides', 'thumbnail', *BOARD_FIELDS, 'created_at', 'updated_at']
        read_only_fields = ['id', *BOARD_READ_ONLY, 'created_at', 'updated_at']

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Please give the design a name.')
        return value[:200]

    def validate_project(self, project):
        if project is not None and project.client_id != self.context['request'].user.id:
            raise serializers.ValidationError('You can only link your own projects.')
        return project

    def validate_rooms(self, value):
        if not value:
            raise serializers.ValidationError('A design needs at least one room.')
        if len(value) > ins.MAX_ROOMS:
            raise serializers.ValidationError(f'At most {ins.MAX_ROOMS} rooms per design.')
        ids = [r['id'] for r in value]
        if len(set(ids)) != len(ids):
            raise serializers.ValidationError('Rooms must have unique ids.')
        return [dict(r) for r in value]

    def validate_price_overrides(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError('price_overrides must be an object {id: price}.')
        clean = {}
        for key, price in value.items():
            if not ins.ID_RE.match(str(key)):
                raise serializers.ValidationError(f'Invalid catalogue id "{key}".')
            if isinstance(price, bool) or not isinstance(price, (int, float)) or not 0 <= price <= ins.MAX_PRICE:
                raise serializers.ValidationError(f'Price for "{key}" must be a number between 0 and {ins.MAX_PRICE}.')
            clean[key] = round(float(price), 2)
        return clean

    def validate_thumbnail(self, value):
        if not value:
            return ''
        if not value.startswith(xs.THUMBNAIL_PREFIXES):
            raise serializers.ValidationError('Thumbnail must be a JPEG, PNG or WebP data URL.')
        if len(value) > xs.MAX_THUMBNAIL_CHARS:
            raise serializers.ValidationError('Thumbnail is too large.')
        return value

    def validate_connections(self, value):
        if len(value) > ins.MAX_CONNECTIONS:
            raise serializers.ValidationError(f'At most {ins.MAX_CONNECTIONS} connections.')
        ids, pairs = set(), set()
        for c in value:
            if c['a'] == c['b']:
                raise serializers.ValidationError('A room cannot be connected to itself.')
            pair = tuple(sorted((c['a'], c['b'])))
            if c['id'] in ids or pair in pairs:
                raise serializers.ValidationError('Each pair of rooms can be connected once.')
            ids.add(c['id']); pairs.add(pair)
        return [dict(c) for c in value]

    def validate(self, attrs):
        if self.instance is None and 'rooms' not in attrs:
            raise serializers.ValidationError({'rooms': 'A design needs at least one room.'})
        rooms = attrs['rooms'] if 'rooms' in attrs else (self.instance.rooms if self.instance else [])
        room_ids = {r['id'] for r in rooms}
        conns = attrs.get('connections')
        if conns is None and 'rooms' in attrs and self.instance is not None:
            conns = [c for c in (self.instance.connections or []) if c.get('a') in room_ids and c.get('b') in room_ids]
            attrs['connections'] = conns          # rooms were replaced: drop doors to rooms that are gone
        for c in conns or []:
            if c['a'] not in room_ids or c['b'] not in room_ids:
                raise serializers.ValidationError({'connections': 'A connection points to a room that does not exist.'})
        return attrs


class InteriorDesignListSerializer(serializers.ModelSerializer):
    room_count = serializers.SerializerMethodField()
    approval_status = serializers.SerializerMethodField()

    class Meta:
        model = InteriorDesign3D
        fields = ['id', 'name', 'thumbnail', 'room_count', 'approval_status', 'created_at', 'updated_at']
        read_only_fields = fields

    def get_room_count(self, obj):
        return len(obj.rooms or [])

    def get_approval_status(self, obj):
        return approval_status(obj)


class InteriorPhotoSerializer(serializers.Serializer):
    image = serializers.CharField(trim_whitespace=False)
    room_type = serializers.ChoiceField(choices=ins.ROOM_TYPES, required=False)

    def validate_image(self, value):
        if not value.startswith(ins.PHOTO_PREFIXES):
            raise serializers.ValidationError('Send the photo as a JPEG, PNG or WebP data URL.')
        if len(value) > ins.MAX_PHOTO_CHARS:
            raise serializers.ValidationError('The photo is too large.')
        return value


class ExteriorPhotoSerializer(serializers.Serializer):
    image = serializers.CharField(trim_whitespace=False)

    def validate_image(self, value):
        if not value.startswith(ins.PHOTO_PREFIXES):
            raise serializers.ValidationError('Send the photo as a JPEG, PNG or WebP data URL.')
        if len(value) > ins.MAX_PHOTO_CHARS:
            raise serializers.ValidationError('The photo is too large.')
        return value


class RoomRedesignSerializer(InteriorPhotoSerializer):
    image = serializers.CharField(required=False, allow_blank=True, trim_whitespace=False)
    room_type = serializers.ChoiceField(choices=tuple(redesign_service.ROOM_TYPES))
    styles = serializers.ListField(
        child=serializers.ChoiceField(choices=redesign_service.STYLES),
        allow_empty=False, max_length=redesign_service.MAX_STYLES,
    )
    idea = serializers.CharField(required=False, allow_blank=True, max_length=redesign_service.MAX_IDEA_CHARS)

    def validate_image(self, value):
        return super().validate_image(value) if value else value

    def validate_styles(self, value):
        return list(dict.fromkeys(value))
