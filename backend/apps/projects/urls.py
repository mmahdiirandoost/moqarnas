from django.urls import path
from .views import (
    ProjectListCreateView, ProjectDetailView, ProjectPhotoUploadView,
    MilestoneListCreateView, MilestoneDetailView, MilestoneApproveView, MilestoneSubmitView,
    ChangeOrderListCreateView, ChangeOrderDetailView, ProjectStatusUpdateView,
)

urlpatterns = [
    path('', ProjectListCreateView.as_view(), name='project-list-create'),
    path('<int:pk>/', ProjectDetailView.as_view(), name='project-detail'),
    path('<int:pk>/status/', ProjectStatusUpdateView.as_view(), name='project-status'),
    path('<int:project_id>/photos/', ProjectPhotoUploadView.as_view(), name='project-photos'),
    path('<int:project_id>/milestones/', MilestoneListCreateView.as_view(), name='milestone-list'),
    path('milestones/<int:pk>/', MilestoneDetailView.as_view(), name='milestone-detail'),
    path('milestones/<int:pk>/submit/', MilestoneSubmitView.as_view(), name='milestone-submit'),
    path('milestones/<int:pk>/approve/', MilestoneApproveView.as_view(), name='milestone-approve'),
    path('<int:project_id>/change-orders/', ChangeOrderListCreateView.as_view(), name='change-order-list'),
    path('change-orders/<int:pk>/', ChangeOrderDetailView.as_view(), name='change-order-detail'),
]
