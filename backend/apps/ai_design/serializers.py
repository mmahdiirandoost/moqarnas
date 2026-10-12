from rest_framework import serializers
from .models import AIDesignRequest, SavedAIDesign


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
