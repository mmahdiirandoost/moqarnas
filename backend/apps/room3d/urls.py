from django.urls import path
from .views import (
    FurnitureCatalogueView, FurnitureCategoryListView,
    RoomDesignListCreateView, RoomDesignDetailView,
    PlaceItemView, UpdateItemView, RemoveItemView,
    SaveLayoutView, GenerateRenderPromptView,
    SeedFurnitureView,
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

    # Admin
    path('seed/', SeedFurnitureView.as_view(), name='seed-furniture'),
]
