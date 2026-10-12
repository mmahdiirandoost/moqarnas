from rest_framework import serializers
from .models import Project, ProjectPhoto, Milestone, ChangeOrder
from apps.users.serializers import UserSerializer


class ProjectPhotoSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ProjectPhoto
        fields = ['id', 'image_url', 'photo_type', 'caption', 'created_at']

    def get_image_url(self, obj):
        request = self.context.get('request')
        if obj.image and request:
            return request.build_absolute_uri(obj.image.url)
        return None


class MilestoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = Milestone
        fields = [
            'id', 'title', 'description', 'order', 'status',
            'amount', 'due_date', 'completed_date',
            'contractor_notes', 'client_feedback', 'payment_released',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class ChangeOrderSerializer(serializers.ModelSerializer):
    requested_by_name = serializers.SerializerMethodField()

    class Meta:
        model = ChangeOrder
        fields = [
            'id', 'title', 'description', 'cost_impact',
            'timeline_impact_days', 'status', 'admin_review_notes',
            'requested_by', 'requested_by_name', 'created_at',
        ]
        read_only_fields = ['id', 'requested_by', 'created_at']

    def get_requested_by_name(self, obj):
        return obj.requested_by.full_name if obj.requested_by else None


class ProjectSerializer(serializers.ModelSerializer):
    client = UserSerializer(read_only=True)
    photos = ProjectPhotoSerializer(many=True, read_only=True)
    milestones = MilestoneSerializer(many=True, read_only=True)
    change_orders = ChangeOrderSerializer(many=True, read_only=True)
    milestone_count = serializers.SerializerMethodField()
    approved_milestones = serializers.SerializerMethodField()
    total_paid = serializers.SerializerMethodField()

    class Meta:
        model = Project
        fields = [
            'id', 'client', 'title', 'description', 'room_type', 'status',
            'style_preference', 'address', 'city', 'zip_code',
            'room_length_ft', 'room_width_ft', 'ceiling_height_ft',
            'budget_min', 'budget_max',
            'desired_start_date', 'desired_end_date',
            'quiz_answers', 'must_haves', 'deal_breakers',
            'compatibility_score', 'compatibility_report',
            'selected_contractor',
            'photos', 'milestones', 'change_orders',
            'milestone_count', 'approved_milestones', 'total_paid',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'client', 'compatibility_score', 'compatibility_report', 'created_at', 'updated_at']

    def get_milestone_count(self, obj):
        return obj.milestones.count()

    def get_approved_milestones(self, obj):
        return obj.milestones.filter(status='approved').count()

    def get_total_paid(self, obj):
        released = obj.milestones.filter(payment_released=True)
        return sum(m.amount for m in released)


class ProjectCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Project
        fields = [
            'title', 'description', 'room_type', 'style_preference',
            'address', 'city', 'zip_code',
            'room_length_ft', 'room_width_ft', 'ceiling_height_ft',
            'budget_min', 'budget_max',
            'desired_start_date', 'desired_end_date',
            'quiz_answers', 'must_haves', 'deal_breakers',
        ]

    def create(self, validated_data):
        validated_data['client'] = self.context['request'].user
        return super().create(validated_data)
