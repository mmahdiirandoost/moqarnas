from django.contrib import admin
from .models import FurnitureItem, RoomDesign3D, RoomDesignItem, ExteriorDesign3D, InteriorDesign3D


@admin.register(FurnitureItem)
class FurnitureItemAdmin(admin.ModelAdmin):
    list_display = ['name', 'category', 'style', 'color', 'price_estimate', 'is_active', 'sort_order']
    list_filter = ['category', 'style', 'is_active']
    search_fields = ['name', 'description', 'material']
    list_editable = ['is_active', 'sort_order']


class RoomDesignItemInline(admin.TabularInline):
    model = RoomDesignItem
    extra = 0
    readonly_fields = ['added_at']


@admin.register(RoomDesign3D)
class RoomDesign3DAdmin(admin.ModelAdmin):
    list_display = ['name', 'user', 'room_type', 'status', 'tokens_used', 'created_at']
    list_filter = ['status', 'room_type']
    search_fields = ['name', 'user__email']
    readonly_fields = ['ai_image_prompt', 'ai_description', 'tokens_used', 'created_at', 'updated_at']
    inlines = [RoomDesignItemInline]


@admin.register(ExteriorDesign3D)
class ExteriorDesign3DAdmin(admin.ModelAdmin):
    list_display = ['id', 'name', 'user', 'updated_at']
    search_fields = ['name', 'user__email']
    readonly_fields = ['params', 'materials', 'created_at', 'updated_at']
    exclude = ['thumbnail']


@admin.register(InteriorDesign3D)
class InteriorDesign3DAdmin(admin.ModelAdmin):
    list_display = ['id', 'name', 'user', 'updated_at']
    search_fields = ['name', 'user__email']
    readonly_fields = ['rooms', 'price_overrides', 'created_at', 'updated_at']
    exclude = ['thumbnail']
