from django.db import models
from apps.users.models import User
from apps.projects.models import Project, Milestone


class Payment(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        PROCESSING = 'processing', 'Processing'
        SUCCEEDED = 'succeeded', 'Succeeded'
        FAILED = 'failed', 'Failed'
        REFUNDED = 'refunded', 'Refunded'
        RELEASED = 'released', 'Released to Contractor'

    class PaymentType(models.TextChoices):
        DEPOSIT = 'deposit', 'Initial Deposit'
        MILESTONE = 'milestone', 'Milestone Payment'
        FINAL = 'final', 'Final Payment'
        REFUND = 'refund', 'Refund'

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='payments')
    milestone = models.ForeignKey(Milestone, on_delete=models.SET_NULL, null=True, blank=True, related_name='payments')
    payer = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='payments_made')
    payee = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='payments_received')

    amount = models.DecimalField(max_digits=12, decimal_places=2)
    platform_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    net_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    payment_type = models.CharField(max_length=20, choices=PaymentType.choices, default=PaymentType.MILESTONE)

    stripe_payment_intent_id = models.CharField(max_length=200, blank=True)
    stripe_transfer_id = models.CharField(max_length=200, blank=True)

    description = models.TextField(blank=True)
    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'payments'
        ordering = ['-created_at']

    def __str__(self):
        return f'${self.amount} — {self.project.title} [{self.status}]'

    def save(self, *args, **kwargs):
        # Calculate net (platform takes 5%)
        self.platform_fee = self.amount * 5 / 100
        self.net_amount = self.amount - self.platform_fee
        super().save(*args, **kwargs)
