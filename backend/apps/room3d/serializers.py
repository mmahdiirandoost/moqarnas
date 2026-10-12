from rest_framework import serializers
from .models import FurnitureItem, RoomDesign3D, RoomDesignItem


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
