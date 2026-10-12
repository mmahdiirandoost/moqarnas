from rest_framework import generics, status, permissions
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter

from .models import FurnitureItem, RoomDesign3D, RoomDesignItem
from .serializers import (
    FurnitureItemSerializer,
    RoomDesign3DSerializer, RoomDesign3DCreateSerializer,
    RoomDesignItemSerializer,
)
from .services import Room3DPromptService


# ── Furniture catalogue ───────────────────────────────────────────────

class FurnitureCatalogueView(generics.ListAPIView):
    """
    GET /api/room3d/furniture/?category=sofa&style=modern
    Returns the full catalogue of selectable design items.
    """
    serializer_class = FurnitureItemSerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [DjangoFilterBackend, SearchFilter]
    filterset_fields = ['category', 'style']
    search_fields = ['name', 'description', 'material', 'color']

    def get_queryset(self):
        return FurnitureItem.objects.filter(is_active=True)


class FurnitureCategoryListView(APIView):
    """GET /api/room3d/furniture/categories/ — grouped by category."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from django.db.models import Count
        categories = (
            FurnitureItem.objects
            .filter(is_active=True)
            .values('category')
            .annotate(count=Count('id'))
            .order_by('category')
        )
        choices = dict(FurnitureItem.Category.choices)
        return Response([
            {'value': c['category'], 'label': choices.get(c['category'], c['category']), 'count': c['count']}
            for c in categories
        ])


# ── Room designs ──────────────────────────────────────────────────────

class RoomDesignListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/room3d/designs/     — user's designs
    POST /api/room3d/designs/     — create new design
    """
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        return RoomDesign3DCreateSerializer if self.request.method == 'POST' else RoomDesign3DSerializer

    def get_queryset(self):
        qs = RoomDesign3D.objects.filter(user=self.request.user).prefetch_related(
            'placed_items__furniture'
        )
        project = self.request.query_params.get('project')
        if project:
            qs = qs.filter(project_id=project)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = RoomDesign3DCreateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        design = serializer.save()
        return Response(
            RoomDesign3DSerializer(design, context={'request': request}).data,
            status=status.HTTP_201_CREATED
        )


class RoomDesignDetailView(generics.RetrieveUpdateDestroyAPIView):
    """GET/PATCH/DELETE /api/room3d/designs/<id>/"""
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        return RoomDesign3DCreateSerializer if self.request.method in ['PUT', 'PATCH'] else RoomDesign3DSerializer

    def get_queryset(self):
        return RoomDesign3D.objects.filter(user=self.request.user).prefetch_related('placed_items__furniture')


# ── Item placement ────────────────────────────────────────────────────

class PlaceItemView(APIView):
    """POST /api/room3d/designs/<design_id>/items/ — add a furniture item to the room"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, design_id):
        design = get_object_or_404(RoomDesign3D, id=design_id, user=request.user)
        serializer = RoomDesignItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item = serializer.save(design=design)

        # Also update the layout_json snapshot
        layout = design.layout_json or []
        layout.append({
            'item_id': item.id,
            'furniture_id': item.furniture_id,
            'name': item.furniture.name,
            'category': item.furniture.category,
            'pos_x': float(item.pos_x),
            'pos_y': float(item.pos_y),
            'pos_z': float(item.pos_z),
            'rotation_y': float(item.rotation_y),
            'scale': float(item.scale),
        })
        design.layout_json = layout
        design.save(update_fields=['layout_json'])

        return Response(RoomDesignItemSerializer(item).data, status=status.HTTP_201_CREATED)


class UpdateItemView(APIView):
    """PATCH /api/room3d/items/<id>/ — update position/rotation of a placed item"""
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        item = get_object_or_404(RoomDesignItem, pk=pk, design__user=request.user)
        for field in ['pos_x', 'pos_y', 'pos_z', 'rotation_y', 'scale', 'custom_label', 'custom_color_hex']:
            if field in request.data:
                setattr(item, field, request.data[field])
        item.save()
        return Response(RoomDesignItemSerializer(item).data)


class RemoveItemView(APIView):
    """DELETE /api/room3d/items/<id>/"""
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, pk):
        item = get_object_or_404(RoomDesignItem, pk=pk, design__user=request.user)
        design = item.design
        item.delete()
        # Rebuild layout_json
        layout = [
            {
                'item_id': i.id,
                'furniture_id': i.furniture_id,
                'name': i.furniture.name,
                'pos_x': float(i.pos_x),
                'pos_y': float(i.pos_y),
                'pos_z': float(i.pos_z),
                'rotation_y': float(i.rotation_y),
            }
            for i in design.placed_items.select_related('furniture').all()
        ]
        design.layout_json = layout
        design.save(update_fields=['layout_json'])
        return Response(status=status.HTTP_204_NO_CONTENT)


class SaveLayoutView(APIView):
    """POST /api/room3d/designs/<id>/save-layout/ — bulk-save entire layout from frontend state"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, design_id):
        design = get_object_or_404(RoomDesign3D, id=design_id, user=request.user)

        # Update room settings
        for field in ['wall_color', 'floor_color', 'floor_material', 'style_description',
                      'lighting_mood', 'room_width_m', 'room_length_m', 'room_height_m']:
            if field in request.data:
                setattr(design, field, request.data[field])

        # Save layout snapshot
        if 'layout_json' in request.data:
            design.layout_json = request.data['layout_json']

        design.save()
        return Response(RoomDesign3DSerializer(design, context={'request': request}).data)


# ── AI render generation ──────────────────────────────────────────────

class GenerateRenderPromptView(APIView):
    """
    POST /api/room3d/designs/<id>/generate-prompt/

    Calls Claude to build a photorealistic image-generation prompt
    from the current room layout + selected items.
    Returns the prompt + suggestions — does NOT call an image API.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, design_id):
        design = get_object_or_404(RoomDesign3D, id=design_id, user=request.user)

        # Build placed items list
        placed = design.placed_items.select_related('furniture').all()
        items_data = [
            {
                'name': pi.furniture.name,
                'category': pi.furniture.category,
                'color': pi.custom_color_hex or pi.furniture.color,
                'material': pi.furniture.material,
                'width_cm': float(pi.furniture.width_cm) if pi.furniture.width_cm else None,
                'depth_cm': float(pi.furniture.depth_cm) if pi.furniture.depth_cm else None,
                'height_cm': float(pi.furniture.height_cm) if pi.furniture.height_cm else None,
                'pos_x': float(pi.pos_x),
                'pos_z': float(pi.pos_z),
                'rotation_y': float(pi.rotation_y),
            }
            for pi in placed
        ]

        service = Room3DPromptService()
        result = service.generate_room_prompt({
            'room_type': design.room_type,
            'room_shape': design.room_shape,
            'room_width_m': float(design.room_width_m),
            'room_length_m': float(design.room_length_m),
            'room_height_m': float(design.room_height_m),
            'wall_color': design.wall_color,
            'floor_color': design.floor_color,
            'floor_material': design.floor_material,
            'style_description': design.style_description,
            'lighting_mood': design.lighting_mood,
            'placed_items': items_data,
        })

        if result.get('error') and not result.get('image_prompt'):
            return Response({'error': result['error']}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # Persist
        design.ai_image_prompt = result.get('image_prompt', '')
        design.ai_description = result.get('description', '')
        design.tokens_used = result.get('tokens_used', 0)
        design.status = RoomDesign3D.Status.RENDERED
        design.save(update_fields=['ai_image_prompt', 'ai_description', 'tokens_used', 'status'])

        return Response({
            'image_prompt': design.ai_image_prompt,
            'description': design.ai_description,
            'camera_angle': result.get('camera_angle', ''),
            'dominant_style': result.get('dominant_style', ''),
            'color_palette_summary': result.get('color_palette_summary', ''),
            'suggestions': result.get('suggestions', []),
            'missing_items': result.get('missing_items', []),
            'estimated_cost_range': result.get('estimated_cost_range', ''),
            'compatibility_score': result.get('compatibility_score', 70),
            'tokens_used': design.tokens_used,
        })


class SeedFurnitureView(APIView):
    """POST /api/room3d/seed/ — populate catalogue with default items (admin only)"""
    permission_classes = [permissions.IsAdminUser]

    def post(self, request):
        from .seed_data import SEED_FURNITURE
        created = 0
        for item in SEED_FURNITURE:
            _, was_created = FurnitureItem.objects.get_or_create(
                name=item['name'], category=item['category'],
                defaults=item
            )
            if was_created:
                created += 1
        return Response({'created': created, 'total': FurnitureItem.objects.count()})
