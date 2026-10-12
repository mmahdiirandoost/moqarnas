from rest_framework import serializers
from .models import ContractorProfile, Bid, ContractorReview
from apps.users.serializers import UserSerializer


class ContractorProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = ContractorProfile
        fields = [
            'id', 'user', 'company_name', 'license_number', 'insurance_number',
            'years_experience', 'specialties', 'service_areas', 'vetting_status',
            'portfolio_url', 'average_rating', 'total_reviews', 'completed_projects',
            'created_at',
        ]
        read_only_fields = ['id', 'user', 'vetting_status', 'average_rating', 'total_reviews', 'created_at']


class BidLineItemSerializer(serializers.Serializer):
    description = serializers.CharField()
    quantity = serializers.DecimalField(max_digits=10, decimal_places=2)
    unit = serializers.CharField()
    unit_price = serializers.DecimalField(max_digits=10, decimal_places=2)
    total = serializers.DecimalField(max_digits=12, decimal_places=2)


class BidSerializer(serializers.ModelSerializer):
    contractor = UserSerializer(read_only=True)
    contractor_profile = serializers.SerializerMethodField()

    class Meta:
        model = Bid
        fields = [
            'id', 'project', 'contractor', 'contractor_profile', 'status',
            'total_amount', 'labor_cost', 'materials_cost', 'contingency_percent',
            'estimated_duration_days', 'proposed_start_date',
            'scope_of_work', 'line_items', 'exclusions',
            'payment_terms', 'warranty_terms', 'notes',
            'platform_reviewed', 'platform_review_notes', 'ai_gap_analysis',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'contractor', 'platform_reviewed', 'ai_gap_analysis', 'created_at']

    def get_contractor_profile(self, obj):
        try:
            return ContractorProfileSerializer(obj.contractor.contractor_profile).data
        except Exception:
            return None


class BidCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Bid
        fields = [
            'project', 'total_amount', 'labor_cost', 'materials_cost', 'contingency_percent',
            'estimated_duration_days', 'proposed_start_date',
            'scope_of_work', 'line_items', 'exclusions',
            'payment_terms', 'warranty_terms', 'notes',
        ]

    def create(self, validated_data):
        validated_data['contractor'] = self.context['request'].user
        return super().create(validated_data)


class ContractorReviewSerializer(serializers.ModelSerializer):
    reviewer_name = serializers.SerializerMethodField()

    class Meta:
        model = ContractorReview
        fields = [
            'id', 'contractor', 'project', 'reviewer', 'reviewer_name',
            'rating', 'title', 'body',
            'quality_rating', 'communication_rating', 'timeline_rating', 'value_rating',
            'created_at',
        ]
        read_only_fields = ['id', 'reviewer', 'created_at']

    def get_reviewer_name(self, obj):
        return obj.reviewer.full_name
