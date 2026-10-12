from rest_framework import serializers
from .models import DesignPackage, DesignImage, DesignMaterial
from apps.users.serializers import UserSerializer


class DesignImageSerializer(serializers.ModelSerializer):
    image_url_resolved = serializers.SerializerMethodField()

    class Meta:
        model = DesignImage
        fields = ['id', 'image_url_resolved', 'image_url', 'image_type', 'caption', 'is_primary', 'created_at']

    def get_image_url_resolved(self, obj):
        if obj.image_url:
            return obj.image_url
        request = self.context.get('request')
        if obj.image and request:
            return request.build_absolute_uri(obj.image.url)
        return None


class DesignMaterialSerializer(serializers.ModelSerializer):
    total_cost = serializers.ReadOnlyField()

    class Meta:
        model = DesignMaterial
        fields = ['id', 'name', 'category', 'brand', 'sku', 'unit_cost', 'quantity', 'unit', 'notes', 'image_url', 'total_cost']


class DesignPackageSerializer(serializers.ModelSerializer):
    designer = UserSerializer(read_only=True)
    images = DesignImageSerializer(many=True, read_only=True)
    design_materials = DesignMaterialSerializer(many=True, read_only=True)
    primary_image = serializers.SerializerMethodField()

    class Meta:
        model = DesignPackage
        fields = [
            'id', 'project', 'designer', 'title', 'description', 'status',
            'compatibility_score', 'compatibility_notes', 'is_buildable', 'flagged_issues',
            'estimated_cost_min', 'estimated_cost_max',
            'materials_list', 'client_feedback', 'revision_notes',
            'images', 'design_materials', 'primary_image',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'designer', 'compatibility_score', 'is_buildable', 'created_at', 'updated_at']

    def get_primary_image(self, obj):
        img = obj.images.filter(is_primary=True).first() or obj.images.first()
        if img:
            return DesignImageSerializer(img, context=self.context).data
        return None


class DesignPackageCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = DesignPackage
        fields = [
            'project', 'title', 'description',
            'estimated_cost_min', 'estimated_cost_max', 'materials_list',
        ]

    def create(self, validated_data):
        validated_data['designer'] = self.context['request'].user
        return super().create(validated_data)
