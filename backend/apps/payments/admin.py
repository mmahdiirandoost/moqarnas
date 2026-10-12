from django.contrib import admin
from .models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ['id', 'project', 'payer', 'payee', 'amount', 'platform_fee', 'net_amount', 'status', 'payment_type', 'created_at']
    list_filter = ['status', 'payment_type']
    search_fields = ['project__title', 'payer__email', 'payee__email', 'stripe_payment_intent_id']
    readonly_fields = ['platform_fee', 'net_amount', 'created_at', 'updated_at']
    fieldsets = (
        ('Payment Details', {'fields': (
            'project', 'milestone', 'payer', 'payee',
            'amount', 'platform_fee', 'net_amount',
            'status', 'payment_type',
        )}),
        ('Stripe', {'fields': ('stripe_payment_intent_id', 'stripe_transfer_id')}),
        ('Notes', {'fields': ('description', 'notes')}),
        ('Timestamps', {'fields': ('created_at', 'updated_at')}),
    )
