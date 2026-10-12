from django.urls import path
from .views import (
    ContractorProfileListView, ContractorProfileDetailView, MyContractorProfileView,
    BidListCreateView, BidDetailView, AcceptBidView,
    ContractorReviewListCreateView,
)

urlpatterns = [
    path('profiles/', ContractorProfileListView.as_view(), name='contractor-list'),
    path('profiles/<int:pk>/', ContractorProfileDetailView.as_view(), name='contractor-detail'),
    path('profiles/me/', MyContractorProfileView.as_view(), name='my-contractor-profile'),
    path('bids/', BidListCreateView.as_view(), name='bid-list-create'),
    path('bids/<int:pk>/', BidDetailView.as_view(), name='bid-detail'),
    path('bids/<int:pk>/accept/', AcceptBidView.as_view(), name='bid-accept'),
    path('<int:contractor_id>/reviews/', ContractorReviewListCreateView.as_view(), name='contractor-reviews'),
]
