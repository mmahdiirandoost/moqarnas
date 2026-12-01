from django.urls import path
from .views import (
    FurnitureCatalogueView, FurnitureCategoryListView,
    RoomDesignListCreateView, RoomDesignDetailView,
    PlaceItemView, UpdateItemView, RemoveItemView,
    SaveLayoutView, GenerateRenderPromptView,
    SeedFurnitureView,
    ExteriorDesignListCreateView, ExteriorDesignDetailView,
    InteriorDesignListCreateView, InteriorDesignDetailView, InteriorPhotoAnalyzeView,
    InteriorShareView, ExteriorShareView, PublicProposalView, PublicProposalRespondView, AIDesign3DView,
    ExteriorPhotoAnalyzeView, RoomRedesignView,
)

urlpatterns = [
    # Furniture catalogue
    path('furniture/', FurnitureCatalogueView.as_view(), name='furniture-list'),
    path('furniture/categories/', FurnitureCategoryListView.as_view(), name='furniture-categories'),

    # Room designs
    path('designs/', RoomDesignListCreateView.as_view(), name='room-design-list'),
    path('designs/<int:pk>/', RoomDesignDetailView.as_view(), name='room-design-detail'),
    path('designs/<int:design_id>/items/', PlaceItemView.as_view(), name='place-item'),
    path('designs/<int:design_id>/save-layout/', SaveLayoutView.as_view(), name='save-layout'),
    path('designs/<int:design_id>/generate-prompt/', GenerateRenderPromptView.as_view(), name='generate-prompt'),

    # Placed item actions
    path('items/<int:pk>/', UpdateItemView.as_view(), name='update-item'),
    path('items/<int:pk>/remove/', RemoveItemView.as_view(), name='remove-item'),

    # 3D exterior designer
    path('exterior/', ExteriorDesignListCreateView.as_view(), name='exterior-list'),
    path('exterior/analyze-photo/', ExteriorPhotoAnalyzeView.as_view(), name='exterior-analyze-photo'),
    path('exterior/<int:pk>/', ExteriorDesignDetailView.as_view(), name='exterior-detail'),
    path('exterior/<int:pk>/share/', ExteriorShareView.as_view(), name='exterior-share'),

    # 3D interior designer
    path('interior/', InteriorDesignListCreateView.as_view(), name='interior-list'),
    path('interior/redesign/', RoomRedesignView.as_view(), name='room-redesign'),
    path('interior/analyze-photo/', InteriorPhotoAnalyzeView.as_view(), name='interior-analyze-photo'),
    path('interior/<int:pk>/', InteriorDesignDetailView.as_view(), name='interior-detail'),
    path('interior/<int:pk>/share/', InteriorShareView.as_view(), name='interior-share'),

    # client proposals (public, secret link) and AI → 3D design
    path('proposal/<str:token>/', PublicProposalView.as_view(), name='proposal'),
    path('proposal/<str:token>/respond/', PublicProposalRespondView.as_view(), name='proposal-respond'),
    path('ai-design/', AIDesign3DView.as_view(), name='ai-design-3d'),

    # Admin
    path('seed/', SeedFurnitureView.as_view(), name='seed-furniture'),
]
