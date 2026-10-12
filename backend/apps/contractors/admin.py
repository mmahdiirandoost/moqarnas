from django.contrib import admin
from .models import ContractorProfile, Bid, ContractorReview


@admin.register(ContractorProfile)
class ContractorProfileAdmin(admin.ModelAdmin):
    list_display = ['user', 'company_name', 'vetting_status', 'average_rating', 'total_reviews', 'completed_projects', 'created_at']
    list_filter = ['vetting_status']
    search_fields = ['user__email', 'company_name', 'license_number']
    list_editable = ['vetting_status']
    readonly_fields = ['average_rating', 'total_reviews', 'created_at', 'updated_at']


@admin.register(Bid)
class BidAdmin(admin.ModelAdmin):
    list_display = ['id', 'contractor', 'project', 'status', 'total_amount', 'estimated_duration_days', 'platform_reviewed', 'created_at']
    list_filter = ['status', 'platform_reviewed']
    search_fields = ['contractor__email', 'project__title']
    list_editable = ['platform_reviewed']
    readonly_fields = ['created_at', 'updated_at']


@admin.register(ContractorReview)
class ContractorReviewAdmin(admin.ModelAdmin):
    list_display = ['id', 'contractor', 'reviewer', 'rating', 'quality_rating', 'communication_rating', 'timeline_rating', 'created_at']
    list_filter = ['rating']
    search_fields = ['contractor__email', 'reviewer__email']
    readonly_fields = ['created_at']
