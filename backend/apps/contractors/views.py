from rest_framework import generics, status, permissions
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404
from django.db.models import Avg
from .models import ContractorProfile, Bid, ContractorReview
from .serializers import (
    ContractorProfileSerializer, BidSerializer, BidCreateSerializer, ContractorReviewSerializer
)
from apps.projects.models import Project


class ContractorProfileListView(generics.ListAPIView):
    serializer_class = ContractorProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = ContractorProfile.objects.filter(vetting_status='approved').select_related('user')
        specialty = self.request.query_params.get('specialty')
        city = self.request.query_params.get('city')
        if specialty:
            qs = qs.filter(specialties__contains=[specialty])
        if city:
            qs = qs.filter(service_areas__contains=[city])
        return qs


class ContractorProfileDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = ContractorProfileSerializer
    queryset = ContractorProfile.objects.all().select_related('user')


class MyContractorProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = ContractorProfileSerializer

    def get_object(self):
        profile, _ = ContractorProfile.objects.get_or_create(user=self.request.user)
        return profile


class BidListCreateView(generics.ListCreateAPIView):
    def get_serializer_class(self):
        return BidCreateSerializer if self.request.method == 'POST' else BidSerializer

    def get_queryset(self):
        user = self.request.user
        project_id = self.request.query_params.get('project')
        qs = Bid.objects.all().select_related('contractor', 'project')
        if project_id:
            qs = qs.filter(project_id=project_id)
        if user.role == 'contractor':
            qs = qs.filter(contractor=user)
        elif user.role == 'client':
            qs = qs.filter(project__client=user)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = BidCreateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        bid = serializer.save()
        return Response(BidSerializer(bid, context={'request': request}).data, status=status.HTTP_201_CREATED)


class BidDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Bid.objects.all().select_related('contractor', 'project')

    def get_serializer_class(self):
        return BidCreateSerializer if self.request.method in ['PUT', 'PATCH'] else BidSerializer


class AcceptBidView(APIView):
    def post(self, request, pk):
        bid = get_object_or_404(Bid, pk=pk)
        project = bid.project
        # Reject all other bids
        Bid.objects.filter(project=project).exclude(pk=pk).update(status=Bid.Status.REJECTED)
        bid.status = Bid.Status.ACCEPTED
        bid.save()
        project.selected_contractor = bid.contractor
        project.status = Project.Status.CONTRACTOR_SELECTED
        project.save()
        return Response({'detail': 'Bid accepted. Contractor assigned to project.'})


class ContractorReviewListCreateView(generics.ListCreateAPIView):
    serializer_class = ContractorReviewSerializer

    def get_queryset(self):
        contractor_id = self.kwargs.get('contractor_id')
        return ContractorReview.objects.filter(contractor_id=contractor_id)

    def perform_create(self, serializer):
        review = serializer.save(reviewer=self.request.user)
        # Recalculate average rating
        contractor_id = review.contractor_id
        avg = ContractorReview.objects.filter(contractor_id=contractor_id).aggregate(Avg('rating'))
        count = ContractorReview.objects.filter(contractor_id=contractor_id).count()
        try:
            profile = ContractorProfile.objects.get(user_id=contractor_id)
            profile.average_rating = avg['rating__avg'] or 0
            profile.total_reviews = count
            profile.save(update_fields=['average_rating', 'total_reviews'])
        except ContractorProfile.DoesNotExist:
            pass
