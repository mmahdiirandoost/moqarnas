import stripe
from django.conf import settings
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404
from .models import Payment
from .serializers import PaymentSerializer
from apps.projects.models import Milestone, Project

stripe.api_key = settings.STRIPE_SECRET_KEY
PLATFORM_FEE_PERCENT = 5


class PaymentListView(generics.ListAPIView):
    """GET /api/payments/ — list payments for current user"""
    serializer_class = PaymentSerializer

    def get_queryset(self):
        user = self.request.user
        project_id = self.request.query_params.get('project')
        qs = Payment.objects.select_related('project', 'milestone', 'payer', 'payee')
        if project_id:
            qs = qs.filter(project_id=project_id)
        if user.role == 'client':
            qs = qs.filter(payer=user)
        elif user.role == 'contractor':
            qs = qs.filter(payee=user)
        return qs


class CreatePaymentIntentView(APIView):
    """POST /api/payments/create-intent/ — create Stripe PaymentIntent for a milestone"""

    def post(self, request):
        milestone_id = request.data.get('milestone_id')
        milestone = get_object_or_404(Milestone, id=milestone_id)
        project = milestone.project

        if project.client != request.user:
            return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        if milestone.payment_released:
            return Response({'error': 'Payment already released for this milestone.'}, status=400)

        amount_cents = int(milestone.amount * 100)

        try:
            intent = stripe.PaymentIntent.create(
                amount=amount_cents,
                currency='usd',
                metadata={
                    'milestone_id': str(milestone.id),
                    'project_id': str(project.id),
                    'client_id': str(request.user.id),
                },
                description=f'Milestone: {milestone.title} — {project.title}',
            )

            payment = Payment.objects.create(
                project=project,
                milestone=milestone,
                payer=request.user,
                payee=project.selected_contractor,
                amount=milestone.amount,
                payment_type=Payment.PaymentType.MILESTONE,
                stripe_payment_intent_id=intent.id,
                description=f'Payment for milestone: {milestone.title}',
            )

            return Response({
                'client_secret': intent.client_secret,
                'publishable_key': settings.STRIPE_PUBLISHABLE_KEY,
                'amount': str(milestone.amount),
                'payment_id': payment.id,
            })

        except stripe.error.StripeError as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)


class ReleaseMilestonePaymentView(APIView):
    """POST /api/payments/milestones/<id>/release/ — release escrow to contractor"""

    def post(self, request, milestone_id):
        milestone = get_object_or_404(Milestone, id=milestone_id)
        project = milestone.project

        if project.client != request.user:
            return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        if milestone.status != Milestone.Status.APPROVED:
            return Response({'error': 'Milestone must be approved before releasing payment.'}, status=400)

        if milestone.payment_released:
            return Response({'error': 'Payment already released.'}, status=400)

        payment = Payment.objects.filter(milestone=milestone).first()
        if not payment:
            return Response({'error': 'No payment found for this milestone.'}, status=404)

        # Production: use Stripe Transfers to contractor's Connect account
        # contractor_profile = project.selected_contractor.contractor_profile
        # transfer = stripe.Transfer.create(
        #     amount=int(payment.net_amount * 100),
        #     currency='usd',
        #     destination=contractor_profile.stripe_account_id,
        #     transfer_group=f'project_{project.id}',
        # )
        # payment.stripe_transfer_id = transfer.id

        payment.status = Payment.Status.RELEASED
        payment.save()
        milestone.payment_released = True
        milestone.save()

        return Response({
            'detail': 'Payment released to contractor.',
            'payment': PaymentSerializer(payment).data,
        })


class PaymentDetailView(generics.RetrieveAPIView):
    """GET /api/payments/<id>/ — single payment detail"""
    serializer_class = PaymentSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Payment.objects.select_related('project', 'milestone', 'payer', 'payee')
        if user.role == 'client':
            return qs.filter(payer=user)
        elif user.role == 'contractor':
            return qs.filter(payee=user)
        return qs  # admin sees all


class PaymentSummaryView(APIView):
    """GET /api/payments/summary/ — totals for dashboard"""

    def get(self, request):
        user = request.user
        if user.role == 'client':
            qs = Payment.objects.filter(payer=user)
        elif user.role == 'contractor':
            qs = Payment.objects.filter(payee=user)
        else:
            qs = Payment.objects.all()

        total_paid = sum(
            p.amount for p in qs.filter(status__in=['succeeded', 'released'])
        )
        total_pending = sum(
            p.amount for p in qs.filter(status='pending')
        )
        return Response({
            'total_paid': total_paid,
            'total_pending': total_pending,
            'transaction_count': qs.count(),
            'released_count': qs.filter(status='released').count(),
        })


@method_decorator(csrf_exempt, name='dispatch')
class StripeWebhookView(APIView):
    """POST /api/payments/webhook/ — Stripe event receiver"""
    permission_classes = []
    authentication_classes = []

    def post(self, request):
        payload = request.body
        sig_header = request.META.get('HTTP_STRIPE_SIGNATURE', '')

        try:
            event = stripe.Webhook.construct_event(
                payload, sig_header, settings.STRIPE_WEBHOOK_SECRET
            )
        except (ValueError, stripe.error.SignatureVerificationError):
            return Response(status=400)

        if event['type'] == 'payment_intent.succeeded':
            intent = event['data']['object']
            payment = Payment.objects.filter(stripe_payment_intent_id=intent['id']).first()
            if payment:
                payment.status = Payment.Status.SUCCEEDED
                payment.save()

        elif event['type'] == 'payment_intent.payment_failed':
            intent = event['data']['object']
            payment = Payment.objects.filter(stripe_payment_intent_id=intent['id']).first()
            if payment:
                payment.status = Payment.Status.FAILED
                payment.save()

        return Response({'status': 'ok'})
