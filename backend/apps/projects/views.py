from rest_framework import generics, status, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.views import APIView
from django_filters.rest_framework import DjangoFilterBackend
from django.shortcuts import get_object_or_404
from .models import Project, ProjectPhoto, Milestone, ChangeOrder
from .serializers import (
    ProjectSerializer, ProjectCreateSerializer,
    ProjectPhotoSerializer, MilestoneSerializer, ChangeOrderSerializer,
)


class IsClientOwnerOrAdmin(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.user.role == 'admin':
            return True
        project = obj if isinstance(obj, Project) else obj.project
        return project.client == request.user


class ProjectListCreateView(generics.ListCreateAPIView):
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['status', 'room_type', 'city']

    def get_serializer_class(self):
        return ProjectCreateSerializer if self.request.method == 'POST' else ProjectSerializer

    def get_queryset(self):
        user = self.request.user
        if user.role == 'admin':
            return Project.objects.all().select_related('client').prefetch_related('photos', 'milestones')
        if user.role == 'contractor':
            return Project.objects.filter(
                status__in=['bidding', 'contractor_selected', 'in_progress', 'completed'],
                selected_contractor=user
            ).select_related('client').prefetch_related('photos', 'milestones')
        return Project.objects.filter(client=user).select_related('client').prefetch_related('photos', 'milestones')

    def create(self, request, *args, **kwargs):
        serializer = ProjectCreateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        project = serializer.save()
        return Response(
            ProjectSerializer(project, context={'request': request}).data,
            status=status.HTTP_201_CREATED
        )


class ProjectDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ProjectSerializer
    permission_classes = [permissions.IsAuthenticated, IsClientOwnerOrAdmin]

    def get_queryset(self):
        return Project.objects.all().select_related('client').prefetch_related('photos', 'milestones', 'change_orders')


class ProjectPhotoUploadView(APIView):
    def post(self, request, project_id):
        project = get_object_or_404(Project, id=project_id)
        serializer = ProjectPhotoSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save(project=project, uploaded_by=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class MilestoneListCreateView(generics.ListCreateAPIView):
    serializer_class = MilestoneSerializer

    def get_queryset(self):
        return Milestone.objects.filter(project_id=self.kwargs['project_id'])

    def perform_create(self, serializer):
        project = get_object_or_404(Project, id=self.kwargs['project_id'])
        serializer.save(project=project)


class MilestoneDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = MilestoneSerializer
    queryset = Milestone.objects.all()


class MilestoneApproveView(APIView):
    def post(self, request, pk):
        milestone = get_object_or_404(Milestone, pk=pk)
        milestone.status = Milestone.Status.APPROVED
        milestone.save()
        return Response({'detail': 'Milestone approved.', 'milestone': MilestoneSerializer(milestone).data})


class MilestoneSubmitView(APIView):
    def post(self, request, pk):
        milestone = get_object_or_404(Milestone, pk=pk)
        milestone.status = Milestone.Status.SUBMITTED
        milestone.contractor_notes = request.data.get('notes', '')
        milestone.save()
        return Response({'detail': 'Milestone submitted for review.', 'milestone': MilestoneSerializer(milestone).data})


class ChangeOrderListCreateView(generics.ListCreateAPIView):
    serializer_class = ChangeOrderSerializer

    def get_queryset(self):
        return ChangeOrder.objects.filter(project_id=self.kwargs['project_id'])

    def perform_create(self, serializer):
        project = get_object_or_404(Project, id=self.kwargs['project_id'])
        serializer.save(project=project, requested_by=self.request.user)


class ChangeOrderDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = ChangeOrderSerializer
    queryset = ChangeOrder.objects.all()


class ProjectStatusUpdateView(APIView):
    def patch(self, request, pk):
        project = get_object_or_404(Project, pk=pk)
        new_status = request.data.get('status')
        if new_status not in dict(Project.Status.choices):
            return Response({'error': 'Invalid status.'}, status=status.HTTP_400_BAD_REQUEST)
        project.status = new_status
        project.save()
        return Response(ProjectSerializer(project, context={'request': request}).data)
