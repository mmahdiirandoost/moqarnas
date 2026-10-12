from django.contrib import admin
from .models import DesignPackage, DesignImage, DesignMaterial


class DesignImageInline(admin.TabularInline):
    model = DesignImage
    extra = 0
    readonly_fields = ['created_at']


class DesignMaterialInline(admin.TabularInline):
    model = DesignMaterial
    extra = 0


@admin.register(DesignPackage)
class DesignPackageAdmin(admin.ModelAdmin):
    list_display = ['title', 'project', 'designer', 'status', 'compatibility_score', 'is_buildable', 'estimated_cost_min', 'estimated_cost_max', 'created_at']
    list_filter = ['status', 'is_buildable']
    search_fields = ['title', 'project__title', 'designer__email']
    readonly_fields = ['compatibility_score', 'is_buildable', 'flagged_issues', 'created_at', 'updated_at']
    inlines = [DesignImageInline, DesignMaterialInline]


@admin.register(DesignImage)
class DesignImageAdmin(admin.ModelAdmin):
    list_display = ['id', 'design', 'image_type', 'is_primary', 'created_at']
    list_filter = ['image_type', 'is_primary']


@admin.register(DesignMaterial)
class DesignMaterialAdmin(admin.ModelAdmin):
    list_display = ['name', 'design', 'category', 'brand', 'unit_cost', 'quantity']
    list_filter = ['category']
    search_fields = ['name', 'brand', 'design__title']
