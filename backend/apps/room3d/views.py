from rest_framework import generics, status, permissions
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.throttling import UserRateThrottle

from apps.ai_design.models import AIDesignRequest
from .redesign_service import RoomRedesignService
from django.shortcuts import get_object_or_404
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter

from .models import FurnitureItem, RoomDesign3D, RoomDesignItem
from .serializers import (
    FurnitureItemSerializer,
    RoomDesign3DSerializer, RoomDesign3DCreateSerializer,
    RoomDesignItemSerializer, RoomRedesignSerializer,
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

    Calls OpenAI to build a photorealistic image-generation prompt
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


# ── 3D exterior designer ──────────────────────────────────────────────
from .models import ExteriorDesign3D
from .serializers import ExteriorDesignSerializer, ExteriorDesignListSerializer


class ExteriorDesignListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/room3d/exterior/   — the user's saved exteriors (light: id, name, thumbnail)
    POST /api/room3d/exterior/   — save a new exterior {name, params, materials, thumbnail?}
    """
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ExteriorDesign3D.objects.filter(user=self.request.user)

    def get_serializer_class(self):
        return ExteriorDesignListSerializer if self.request.method == 'GET' else ExteriorDesignSerializer

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class ExteriorDesignDetailView(generics.RetrieveUpdateDestroyAPIView):
    """GET / PUT / PATCH / DELETE /api/room3d/exterior/<id>/"""
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ExteriorDesignSerializer

    def get_queryset(self):
        return ExteriorDesign3D.objects.filter(user=self.request.user)


# ── 3D interior designer ──────────────────────────────────────────────
from .models import InteriorDesign3D
from .serializers import InteriorDesignSerializer, InteriorDesignListSerializer, InteriorPhotoSerializer
from .photo_service import RoomPhotoService, PhotoError


class InteriorDesignListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/room3d/interior/   — the user's saved interiors (light: id, name, thumbnail, room_count)
    POST /api/room3d/interior/   — save a new interior {name, rooms, price_overrides?, thumbnail?}
    """
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return InteriorDesign3D.objects.filter(user=self.request.user)

    def get_serializer_class(self):
        return InteriorDesignListSerializer if self.request.method == 'GET' else InteriorDesignSerializer

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class InteriorDesignDetailView(generics.RetrieveUpdateDestroyAPIView):
    """GET / PUT / PATCH / DELETE /api/room3d/interior/<id>/"""
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = InteriorDesignSerializer

    def get_queryset(self):
        return InteriorDesign3D.objects.filter(user=self.request.user)


class InteriorPhotoAnalyzeView(APIView):
    """
    POST /api/room3d/interior/analyze-photo/  {image: dataURL, room_type?}
    Optional: reads a photo of the real room and suggests type, size, colours and furniture.
    Nothing is stored — the photo itself is saved with the design only when the user saves.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        ser = InteriorPhotoSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            analysis, tokens = RoomPhotoService().analyze(
                ser.validated_data['image'], ser.validated_data.get('room_type'))
        except PhotoError as e:
            return Response({'error': e.message}, status=e.status_code)
        return Response({**analysis, 'tokens_used': tokens})


# ── client proposals (shared link) and AI → 3D design ─────────────────
import secrets
from django.utils import timezone
from rest_framework.throttling import AnonRateThrottle
from .ai_design_service import AIDesignService, AIDesignRequestSerializer
from apps.ai_design.openai_service import AIError


class _ShareView(APIView):
    """
    POST   /api/room3d/<kind>/<id>/share/   — create (or rotate with {"rotate": true}) the client proposal link;
                                             {"reset_approval": true} clears the client's previous answer
    DELETE /api/room3d/<kind>/<id>/share/   — revoke the link
    """
    permission_classes = [permissions.IsAuthenticated]
    model = None

    def get_object(self, request, pk):
        return get_object_or_404(self.model, pk=pk, user=request.user)

    def post(self, request, pk):
        design = self.get_object(request, pk)
        fields = []
        if not design.share_token or request.data.get('rotate'):
            design.share_token = secrets.token_urlsafe(24)
            fields.append('share_token')
        if request.data.get('reset_approval'):
            design.approval = {}
            fields.append('approval')
        if fields:
            design.save(update_fields=fields)
        return Response({'share_token': design.share_token, 'approval': design.approval})

    def delete(self, request, pk):
        design = self.get_object(request, pk)
        design.share_token = None
        design.save(update_fields=['share_token'])
        return Response(status=status.HTTP_204_NO_CONTENT)


class InteriorShareView(_ShareView):
    model = InteriorDesign3D


class ExteriorShareView(_ShareView):
    model = ExteriorDesign3D


def _find_shared(token):
    for kind, model in (('interior', InteriorDesign3D), ('exterior', ExteriorDesign3D)):
        design = model.objects.filter(share_token=token).select_related('user').first()
        if design:
            return kind, design
    return None, None


class ProposalRateThrottle(AnonRateThrottle):
    rate = '60/hour'


class PublicProposalView(APIView):
    """
    GET /api/room3d/proposal/<token>/  — what the client sees: the design (to price it), the board and the designer.
    No login: whoever has the secret link can view it.
    """
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request, token):
        kind, d = _find_shared(token)
        if not d:
            return Response({'error': 'This proposal link is not valid any more.'}, status=404)
        designer = d.user
        data = {
            'kind': kind, 'name': d.name, 'thumbnail': d.thumbnail, 'updated_at': d.updated_at,
            'board': d.board, 'brief': d.brief, 'approval': d.approval,
            'designer': {'name': getattr(designer, 'full_name', '') or designer.get_username(), 'email': designer.email},
        }
        if kind == 'interior':
            data.update(rooms=d.rooms, connections=d.connections, price_overrides=d.price_overrides)
        else:
            data.update(params=d.params, materials=d.materials)
        return Response(data)


class PublicProposalRespondView(APIView):
    """POST /api/room3d/proposal/<token>/respond/  {decision: approve|decline, name, comment, total}"""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [ProposalRateThrottle]

    def post(self, request, token):
        kind, d = _find_shared(token)
        if not d:
            return Response({'error': 'This proposal link is not valid any more.'}, status=404)
        decision = request.data.get('decision')
        name = str(request.data.get('name') or '').strip()[:120]
        comment = str(request.data.get('comment') or '').strip()[:2000]
        if decision not in ('approve', 'decline'):
            return Response({'error': 'Choose approve or decline.'}, status=400)
        if not name:
            return Response({'error': 'Please type your full name to sign.'}, status=400)
        try:
            total = round(float(request.data.get('total') or 0), 2)
        except (TypeError, ValueError):
            total = 0
        d.approval = {
            'status': 'approved' if decision == 'approve' else 'declined',
            'name': name, 'comment': comment, 'total': total,
            'at': timezone.now().isoformat(), 'design_updated_at': d.updated_at.isoformat(),
        }
        # a queryset update leaves updated_at alone, so "changed since the client signed" stays detectable
        type(d).objects.filter(pk=d.pk).update(approval=d.approval)
        return Response({'approval': d.approval})


class AIDesign3DView(APIView):
    """
    POST /api/room3d/ai-design/  {kind, idea, style?, colors?, budget?, rooms?, materials, furniture?}
    Returns a design built only from the catalogue that was sent. Nothing is saved here.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        ser = AIDesignRequestSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            result, tokens = AIDesignService().design(ser.validated_data)
        except AIError as e:
            return Response({'error': e.message}, status=e.status_code)
        return Response({**result, 'tokens_used': tokens})


from .photo_service import HousePhotoService
from .serializers import ExteriorPhotoSerializer


class ExteriorPhotoAnalyzeView(APIView):
    """
    POST /api/room3d/exterior/analyze-photo/  {image: dataURL}
    Optional: reads a photo of the house — floors, roof, garage, porch, windows, wall / roof materials and colours.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        ser = ExteriorPhotoSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            analysis, tokens = HousePhotoService().analyze(ser.validated_data['image'])
        except PhotoError as e:
            return Response({'error': e.message}, status=e.status_code)
        return Response({**analysis, 'tokens_used': tokens})


class RoomRedesignThrottle(UserRateThrottle):
    scope = 'room_redesign'
    rate = '10/hour'


class RoomRedesignView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [RoomRedesignThrottle]

    def post(self, request):
        serializer = RoomRedesignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        image = data.get('image')
        idea = data.get('idea', '')
        styles = data['styles']
        try:
            variations, tokens = RoomRedesignService().redesign(data['room_type'], styles, idea, image)
        except AIError as exc:
            return Response({'error': exc.message}, status=exc.status_code)

        first = variations[0]
        saved = AIDesignRequest.objects.create(
            user=request.user,
            design_type=AIDesignRequest.DesignType.INTERIOR,
            room_type=data['room_type'],
            user_idea=idea or f"Restyle my room ({', '.join(styles)})",
            style=', '.join(styles),
            status=AIDesignRequest.Status.COMPLETED,
            generated_description=first['title'],
            design_concept=first['concept'],
            color_scheme={color['role'] or color['name']: color['hex'] for color in first['palette']},
            materials_suggestions=first['materials'],
            shopping_list=first['shop_the_look'],
            generated_images=variations,
            tokens_used=tokens,
        )
        return Response({
            'id': saved.id, 'had_photo': bool(image), 'variations': variations, 'tokens_used': tokens,
        })
