from django.urls import path
from .views import (
    GenerateDesignView,
    AIDesignListView,
    AIDesignDetailView,
    SaveDesignView,
    SavedDesignListView,
    RefineImagePromptView,
    CompatibilityCheckView,
    FloorPlanListCreateView,
    FloorPlanDetailView,
    FloorPlanAnalyzeView,
    FloorPlanGenerateView,
)

urlpatterns = [
    # Floor plan 2-step flow
    path('floor-plans/', FloorPlanListCreateView.as_view(), name='floorplan-list'),
    path('floor-plans/<int:pk>/', FloorPlanDetailView.as_view(), name='floorplan-detail'),
    path('floor-plans/<int:pk>/analyze/', FloorPlanAnalyzeView.as_view(), name='floorplan-analyze'),
    path('floor-plans/<int:pk>/generate/', FloorPlanGenerateView.as_view(), name='floorplan-generate'),

    path('generate/', GenerateDesignView.as_view(), name='ai-generate'),
    path('history/', AIDesignListView.as_view(), name='ai-history'),
    path('saved/', SavedDesignListView.as_view(), name='ai-saved'),
    path('compatibility/', CompatibilityCheckView.as_view(), name='ai-compatibility'),
    path('<int:pk>/', AIDesignDetailView.as_view(), name='ai-detail'),
    path('<int:pk>/save/', SaveDesignView.as_view(), name='ai-save'),
    path('<int:pk>/refine-prompt/', RefineImagePromptView.as_view(), name='ai-refine-prompt'),
]
