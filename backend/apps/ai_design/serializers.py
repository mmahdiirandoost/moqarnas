from rest_framework import serializers
from .models import AIDesignRequest, SavedAIDesign, FloorPlanDesign


class AIDesignRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = AIDesignRequest
        fields = [
            'id','user','project','design_type',
            'room_type','user_idea','style','color_palette',
            'budget_range','room_dimensions','special_requirements',
            'status','generated_description','design_concept',
            'materials_suggestions','color_scheme','estimated_cost_breakdown',
            'image_prompt','generated_images','compatibility_notes',
            'shopping_list','contractor_brief',
            'tokens_used','error_message','created_at','updated_at',
        ]
        read_only_fields = [
            'id','user','status','generated_description','design_concept',
            'materials_suggestions','color_scheme','estimated_cost_breakdown',
            'image_prompt','generated_images','compatibility_notes',
            'shopping_list','contractor_brief','tokens_used','error_message',
            'created_at','updated_at',
        ]


class AIDesignRequestListSerializer(serializers.ModelSerializer):
    class Meta:
        model = AIDesignRequest
        fields = ['id','design_type','room_type','user_idea','style',
                  'status','tokens_used','generated_description','created_at']


class SavedAIDesignSerializer(serializers.ModelSerializer):
    ai_request = AIDesignRequestSerializer(read_only=True)
    ai_request_id = serializers.PrimaryKeyRelatedField(
        queryset=AIDesignRequest.objects.all(), source='ai_request', write_only=True)

    class Meta:
        model = SavedAIDesign
        fields = ['id','user','ai_request','ai_request_id','project','title','notes','created_at']
        read_only_fields = ['id','user','created_at']


class FloorPlanDesignSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = FloorPlanDesign
        fields = [
            'id', 'name', 'project', 'image_url', 'status',
            'analysis', 'description', 'style', 'must_haves',
            'budget_range', 'keep_structure', 'result',
            'tokens_used', 'created_at', 'updated_at',
        ]
        read_only_fields = fields

    def get_image_url(self, obj):
        if not obj.original_image:
            return None
        request = self.context.get('request')
        url = obj.original_image.url
        return request.build_absolute_uri(url) if request else url


class FloorPlanListSerializer(FloorPlanDesignSerializer):
    room_count = serializers.SerializerMethodField()

    class Meta(FloorPlanDesignSerializer.Meta):
        fields = ['id', 'name', 'image_url', 'status', 'room_count', 'created_at']
        read_only_fields = fields

    def get_room_count(self, obj):
        return len((obj.analysis or {}).get('rooms', []))
