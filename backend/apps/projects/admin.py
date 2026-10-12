from django.contrib import admin
from .models import Project, ProjectPhoto, Milestone, ChangeOrder


class MilestoneInline(admin.TabularInline):
    model = Milestone
    extra = 0


class ProjectPhotoInline(admin.TabularInline):
    model = ProjectPhoto
    extra = 0


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ['title', 'client', 'room_type', 'status', 'city', 'budget_min', 'budget_max', 'compatibility_score', 'created_at']
    list_filter = ['status', 'room_type', 'city']
    search_fields = ['title', 'client__email', 'client__first_name']
    inlines = [MilestoneInline, ProjectPhotoInline]
    readonly_fields = ['compatibility_score', 'compatibility_report', 'created_at', 'updated_at']


@admin.register(Milestone)
class MilestoneAdmin(admin.ModelAdmin):
    list_display = ['title', 'project', 'status', 'amount', 'payment_released', 'due_date']
    list_filter = ['status', 'payment_released']


@admin.register(ChangeOrder)
class ChangeOrderAdmin(admin.ModelAdmin):
    list_display = ['title', 'project', 'status', 'cost_impact', 'created_at']
    list_filter = ['status']
