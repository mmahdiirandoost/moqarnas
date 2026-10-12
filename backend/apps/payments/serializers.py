from rest_framework import serializers
from .models import Payment


class PaymentSerializer(serializers.ModelSerializer):
    payer_name = serializers.SerializerMethodField()
    payee_name = serializers.SerializerMethodField()
    project_title = serializers.SerializerMethodField()
    milestone_title = serializers.SerializerMethodField()

    class Meta:
        model = Payment
        fields = [
            'id', 'project', 'project_title',
            'milestone', 'milestone_title',
            'payer', 'payer_name',
            'payee', 'payee_name',
            'amount', 'platform_fee', 'net_amount',
            'status', 'payment_type',
            'stripe_payment_intent_id',
            'description', 'notes',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'payer', 'platform_fee', 'net_amount',
            'stripe_payment_intent_id', 'created_at', 'updated_at',
        ]

    def get_payer_name(self, obj):
        return obj.payer.get_full_name() if obj.payer else None

    def get_payee_name(self, obj):
        return obj.payee.get_full_name() if obj.payee else None

    def get_project_title(self, obj):
        return obj.project.title if obj.project else None

    def get_milestone_title(self, obj):
        return obj.milestone.title if obj.milestone else None


class PaymentIntentResponseSerializer(serializers.Serializer):
    """Response shape for Stripe PaymentIntent creation."""
    client_secret = serializers.CharField()
    publishable_key = serializers.CharField()
    amount = serializers.DecimalField(max_digits=12, decimal_places=2)
    payment_id = serializers.IntegerField()
