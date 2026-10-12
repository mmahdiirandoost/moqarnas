from django.urls import path
from .views import (
    PaymentListView, PaymentDetailView, PaymentSummaryView,
    CreatePaymentIntentView, ReleaseMilestonePaymentView,
    StripeWebhookView,
)

urlpatterns = [
    path('', PaymentListView.as_view(), name='payment-list'),
    path('summary/', PaymentSummaryView.as_view(), name='payment-summary'),
    path('<int:pk>/', PaymentDetailView.as_view(), name='payment-detail'),
    path('create-intent/', CreatePaymentIntentView.as_view(), name='create-payment-intent'),
    path('milestones/<int:milestone_id>/release/', ReleaseMilestonePaymentView.as_view(), name='release-payment'),
    path('webhook/', StripeWebhookView.as_view(), name='stripe-webhook'),
]
