from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404

from .models import AIDesignRequest, SavedAIDesign
from .serializers import (
    AIDesignRequestSerializer, AIDesignRequestListSerializer,
    SavedAIDesignSerializer,
)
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
