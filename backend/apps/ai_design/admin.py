from django.contrib import admin
from .models import AIDesignRequest, SavedAIDesign, FloorPlanDesign


@admin.register(AIDesignRequest)
class AIDesignRequestAdmin(admin.ModelAdmin):
    list_display = ['id', 'user', 'room_type', 'style', 'status', 'tokens_used', 'created_at']
    list_filter = ['status', 'room_type']
    search_fields = ['user__email', 'user_idea']
    readonly_fields = [
        'generated_description', 'design_concept', 'materials_suggestions',
        'color_scheme', 'estimated_cost_breakdown', 'image_prompt',
        'shopping_list', 'contractor_brief', 'compatibility_notes',
        'tokens_used', 'error_message', 'created_at', 'updated_at',
    ]
    fieldsets = (
        ('User Input', {'fields': (
            'user', 'project', 'room_type', 'user_idea', 'style',
            'color_palette', 'budget_range', 'room_dimensions', 'special_requirements'
        )}),
        ('Status', {'fields': ('status', 'tokens_used', 'error_message')}),
        ('AI Output', {'classes': ('collapse',), 'fields': (
            'generated_description', 'design_concept', 'color_scheme',
            'materials_suggestions', 'estimated_cost_breakdown',
            'shopping_list', 'contractor_brief', 'compatibility_notes', 'image_prompt'
        )}),
        ('Timestamps', {'fields': ('created_at', 'updated_at')}),
    )


@admin.register(SavedAIDesign)
class SavedAIDesignAdmin(admin.ModelAdmin):
    list_display = ['id', 'user', 'title', 'project', 'created_at']
    search_fields = ['user__email', 'title']


@admin.register(FloorPlanDesign)
class FloorPlanDesignAdmin(admin.ModelAdmin):
    list_display = ['id', 'name', 'user', 'status', 'tokens_used', 'created_at']
    list_filter = ['status']
    search_fields = ['name', 'user__email', 'description']
    readonly_fields = ['analysis', 'result', 'tokens_used', 'created_at', 'updated_at']
