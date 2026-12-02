from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404

from .models import AIDesignRequest, SavedAIDesign
from .serializers import (
    AIDesignRequestSerializer, AIDesignRequestListSerializer,
    SavedAIDesignSerializer,
)
from .openai_service import AIError
from .services import AIDesignService


class GenerateDesignView(APIView):
    """POST /api/ai/generate/  — supports design_type: interior|exterior|floor"""

    def post(self, request):
        required = ['room_type', 'user_idea']
        for f in required:
            if not request.data.get(f):
                return Response({'error': f'{f} is required.'}, status=400)

        design_type = request.data.get('design_type', 'interior')
        if design_type not in ('interior', 'exterior', 'floor'):
            design_type = 'interior'

        req = AIDesignRequest.objects.create(
            user=request.user,
            project_id=request.data.get('project') or None,
            design_type=design_type,
            room_type=request.data['room_type'],
            user_idea=request.data['user_idea'],
            style=request.data.get('style', ''),
            color_palette=request.data.get('color_palette', ''),
            budget_range=request.data.get('budget_range', ''),
            room_dimensions=request.data.get('room_dimensions', ''),
            special_requirements=request.data.get('special_requirements', ''),
            status=AIDesignRequest.Status.PROCESSING,
        )

        svc = AIDesignService()
        try:
            result = svc.generate_design({
                'design_type': design_type,
                'room_type': req.room_type,
                'user_idea': req.user_idea,
                'style': req.style,
                'color_palette': req.color_palette,
                'budget_range': req.budget_range,
                'room_dimensions': req.room_dimensions,
                'special_requirements': req.special_requirements,
            })
        except AIError as exc:
            req.status = AIDesignRequest.Status.FAILED
            req.error_message = exc.message
            req.save(update_fields=['status', 'error_message', 'updated_at'])
            return Response({'error': exc.message}, status=exc.status_code)

        if result.get('error') and not result.get('design_concept'):
            req.status = AIDesignRequest.Status.FAILED
            req.error_message = result['error']
            req.save()
            return Response({'error': result['error']}, status=500)

        req.status               = AIDesignRequest.Status.COMPLETED
        req.design_concept       = result.get('design_concept', '')
        req.generated_description = result.get('style_name', '')
        req.materials_suggestions = result.get('materials_suggestions', [])
        req.color_scheme          = result.get('color_scheme', {})
        req.estimated_cost_breakdown = result.get('estimated_cost_breakdown', {})
        req.image_prompt          = result.get('image_prompt', '')
        req.shopping_list         = result.get('shopping_list', [])
        req.contractor_brief      = result.get('contractor_brief', '')
        req.compatibility_notes   = result.get('compatibility_notes', '')
        req.tokens_used           = result.get('tokens_used', 0)
        req.save()

        return Response(AIDesignRequestSerializer(req).data, status=201)


class AIDesignListView(generics.ListAPIView):
    """GET /api/ai/history/?design_type=interior|exterior|floor"""
    serializer_class = AIDesignRequestListSerializer

    def get_queryset(self):
        qs = AIDesignRequest.objects.filter(user=self.request.user)
        dtype   = self.request.query_params.get('design_type')
        project = self.request.query_params.get('project')
        if dtype:   qs = qs.filter(design_type=dtype)
        if project: qs = qs.filter(project_id=project)
        if self.request.query_params.get('redesign') == '1':
            qs = qs.filter(design_type=AIDesignRequest.DesignType.INTERIOR, generated_images__0__has_key='svg')
        return qs


class AIDesignDetailView(generics.RetrieveDestroyAPIView):
    serializer_class = AIDesignRequestSerializer
    def get_queryset(self):
        return AIDesignRequest.objects.filter(user=self.request.user)


class SaveDesignView(APIView):
    def post(self, request, pk):
        req = get_object_or_404(AIDesignRequest, pk=pk, user=request.user)
        saved = SavedAIDesign.objects.create(
            user=request.user, ai_request=req,
            project_id=request.data.get('project') or None,
            title=request.data.get('title', f'{req.design_type} – {req.room_type}'),
            notes=request.data.get('notes', ''),
        )
        return Response(SavedAIDesignSerializer(saved).data, status=201)


class SavedDesignListView(generics.ListAPIView):
    serializer_class = SavedAIDesignSerializer
    def get_queryset(self):
        return SavedAIDesign.objects.filter(user=self.request.user).select_related('ai_request')


class RefineImagePromptView(APIView):
    def post(self, request, pk):
        req = get_object_or_404(AIDesignRequest, pk=pk, user=request.user)
        svc = AIDesignService()
        prompt = svc.generate_image_description(
            req.design_concept, req.room_type, req.style, req.design_type)
        req.image_prompt = prompt
        req.save(update_fields=['image_prompt'])
        return Response({'image_prompt': prompt})


class CompatibilityCheckView(APIView):
    def post(self, request):
        ai_id = request.data.get('ai_request_id')
        proj_id = request.data.get('project_id')
        if not ai_id or not proj_id:
            return Response({'error': 'ai_request_id and project_id required.'}, status=400)
        req = get_object_or_404(AIDesignRequest, id=ai_id, user=request.user)
        from apps.projects.models import Project
        project = get_object_or_404(Project, id=proj_id)
        svc = AIDesignService()
        result = svc.analyze_compatibility(
            {'concept': req.design_concept, 'materials': req.materials_suggestions},
            {'room_type': project.room_type, 'budget_min': float(project.budget_min),
             'budget_max': float(project.budget_max), 'style_preference': project.style_preference,
             'must_haves': project.must_haves, 'deal_breakers': project.deal_breakers},
        )
        project.compatibility_score = result.get('score', 50)
        project.compatibility_report = result
        project.save(update_fields=['compatibility_score', 'compatibility_report'])
        return Response(result)


# ─────────────────────────────────────────────────────────────────────
# Floor plan: 2-step flow  (upload+analyze  ->  describe+generate)
# ─────────────────────────────────────────────────────────────────────
from django.core.files.base import ContentFile
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

from .models import FloorPlanDesign
from .serializers import FloorPlanDesignSerializer, FloorPlanListSerializer
from .floor_plan_service import FloorPlanService, FloorPlanError, prepare_image


def _fp_error(err):
    return Response({'error': err.message}, status=err.status_code)


class FloorPlanListCreateView(APIView):
    """
    GET  /api/ai/floor-plans/   — the user's floor plans
    POST /api/ai/floor-plans/   — STEP 1: multipart {image, name?, project?}
                                  stores the image, has OpenAI read it, returns the analysis
    """
    parser_classes = [MultiPartParser, FormParser]

    def get(self, request):
        qs = FloorPlanDesign.objects.filter(user=request.user)
        return Response(FloorPlanListSerializer(qs, many=True, context={'request': request}).data)

    def post(self, request):
        upload = request.FILES.get('image')
        if not upload:
            return Response({'error': 'Please choose a floor plan image to upload.'}, status=400)

        try:
            image_bytes, media_type, ext = prepare_image(upload)
            service = FloorPlanService()          # fails fast if the API key is missing
            analysis, tokens = service.analyze(image_bytes, media_type)
        except FloorPlanError as e:
            return _fp_error(e)

        plan = FloorPlanDesign(
            user=request.user,
            project_id=request.data.get('project') or None,
            name=(request.data.get('name') or '').strip()[:200] or 'My floor plan',
            analysis=analysis,
            status=FloorPlanDesign.Status.ANALYZED,
            tokens_used=tokens,
        )
        plan.original_image.save(f'plan.{ext}', ContentFile(image_bytes), save=False)
        plan.save()
        return Response(
            FloorPlanDesignSerializer(plan, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )


class FloorPlanDetailView(generics.RetrieveDestroyAPIView):
    """GET/DELETE /api/ai/floor-plans/<id>/"""
    serializer_class = FloorPlanDesignSerializer

    def get_queryset(self):
        return FloorPlanDesign.objects.filter(user=self.request.user)

    def perform_destroy(self, instance):
        if instance.original_image:
            instance.original_image.delete(save=False)
        instance.delete()


class FloorPlanAnalyzeView(APIView):
    """POST /api/ai/floor-plans/<id>/analyze/ — re-run step 1 on the stored image."""

    def post(self, request, pk):
        plan = get_object_or_404(FloorPlanDesign, pk=pk, user=request.user)
        try:
            with plan.original_image.open('rb') as fh:
                data = fh.read()
            media_type = 'image/jpeg' if plan.original_image.name.lower().endswith(('.jpg', '.jpeg')) else 'image/png'
            analysis, tokens = FloorPlanService().analyze(data, media_type)
        except FloorPlanError as e:
            return _fp_error(e)

        plan.analysis = analysis
        plan.result = {}
        plan.status = FloorPlanDesign.Status.ANALYZED
        plan.tokens_used += tokens
        plan.save()
        return Response(FloorPlanDesignSerializer(plan, context={'request': request}).data)


class FloorPlanGenerateView(APIView):
    """
    POST /api/ai/floor-plans/<id>/generate/ — STEP 2
    Body: {description, style?, must_haves?, budget_range?, keep_structure?}
    """
    parser_classes = [JSONParser, FormParser, MultiPartParser]

    def post(self, request, pk):
        plan = get_object_or_404(FloorPlanDesign, pk=pk, user=request.user)

        description = (request.data.get('description') or '').strip()
        if len(description) < 10:
            return Response(
                {'error': 'Please describe what you want in at least a sentence (10+ characters).'}, status=400)

        keep = request.data.get('keep_structure', True)
        keep = keep if isinstance(keep, bool) else str(keep).lower() not in ('false', '0', 'no')

        fields = {
            'description': description[:3000],
            'style': (request.data.get('style') or '')[:100],
            'must_haves': (request.data.get('must_haves') or '')[:1500],
            'budget_range': (request.data.get('budget_range') or '')[:100],
            'keep_structure': keep,
        }

        try:
            result, tokens = FloorPlanService().generate(plan.analysis, **fields)
        except FloorPlanError as e:
            return _fp_error(e)

        for k, v in fields.items():
            setattr(plan, k, v)
        plan.result = result
        plan.status = FloorPlanDesign.Status.GENERATED
        plan.tokens_used += tokens
        plan.save()
        return Response(FloorPlanDesignSerializer(plan, context={'request': request}).data)
