from rest_framework import generics, status, permissions
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404
from .models import DesignPackage, DesignImage, DesignMaterial
from .serializers import DesignPackageSerializer, DesignPackageCreateSerializer, DesignImageSerializer, DesignMaterialSerializer
from apps.projects.models import Project


class DesignPackageListCreateView(generics.ListCreateAPIView):
    def get_serializer_class(self):
        return DesignPackageCreateSerializer if self.request.method == 'POST' else DesignPackageSerializer

    def get_queryset(self):
        project_id = self.request.query_params.get('project')
        qs = DesignPackage.objects.all().select_related('designer').prefetch_related('images', 'design_materials')
        if project_id:
            qs = qs.filter(project_id=project_id)
        user = self.request.user
        if user.role == 'client':
            qs = qs.filter(project__client=user)
        elif user.role == 'designer':
            qs = qs.filter(designer=user)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = DesignPackageCreateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        design = serializer.save()
        # Run compatibility check after creation
        self._run_compatibility_check(design)
        return Response(
            DesignPackageSerializer(design, context={'request': request}).data,
            status=status.HTTP_201_CREATED
        )

    def _run_compatibility_check(self, design):
        """Basic rule-based compatibility check. Extend with AI for smarter analysis."""
        project = design.project
        issues = []
        score = 100

        # Budget check
        if design.estimated_cost_min and project.budget_max:
            if design.estimated_cost_min > project.budget_max:
                issues.append({'type': 'budget', 'severity': 'high',
                                'message': f'Estimated minimum cost (${design.estimated_cost_min}) exceeds client budget (${project.budget_max})'})
                score -= 40
            elif design.estimated_cost_max and design.estimated_cost_max > project.budget_max:
                issues.append({'type': 'budget', 'severity': 'medium',
                                'message': 'Estimated maximum cost may exceed client budget'})
                score -= 15

        # Room size check for materials
        if project.room_length_ft and project.room_width_ft:
            area = float(project.room_length_ft) * float(project.room_width_ft)
            if area < 30 and project.room_type == 'bathroom':
                issues.append({'type': 'space', 'severity': 'low',
                                'message': 'Small bathroom may limit fixture options'})
                score -= 10

        design.flagged_issues = issues
        design.compatibility_score = max(0, score)
        design.is_buildable = score >= 40
        design.save(update_fields=['flagged_issues', 'compatibility_score', 'is_buildable'])


class DesignPackageDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = DesignPackage.objects.all().select_related('designer').prefetch_related('images', 'design_materials')

    def get_serializer_class(self):
        return DesignPackageCreateSerializer if self.request.method in ['PUT', 'PATCH'] else DesignPackageSerializer


class DesignApproveView(APIView):
    def post(self, request, pk):
        design = get_object_or_404(DesignPackage, pk=pk)
        design.status = DesignPackage.Status.APPROVED
        design.client_feedback = request.data.get('feedback', '')
        design.save()
        # Move project to bidding stage
        project = design.project
        if project.status == 'design_pending':
            project.status = 'bidding'
            project.save()
        return Response({'detail': 'Design approved. Project moved to bidding.'})


class DesignRejectView(APIView):
    def post(self, request, pk):
        design = get_object_or_404(DesignPackage, pk=pk)
        design.status = DesignPackage.Status.REVISION_REQUESTED
        design.revision_notes = request.data.get('notes', '')
        design.save()
        return Response({'detail': 'Revision requested.'})


class DesignImageCreateView(APIView):
    def post(self, request, design_id):
        design = get_object_or_404(DesignPackage, id=design_id)
        serializer = DesignImageSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save(design=design)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class DesignMaterialListCreateView(generics.ListCreateAPIView):
    serializer_class = DesignMaterialSerializer

    def get_queryset(self):
        return DesignMaterial.objects.filter(design_id=self.kwargs['design_id'])

    def perform_create(self, serializer):
        design = get_object_or_404(DesignPackage, id=self.kwargs['design_id'])
        serializer.save(design=design)
