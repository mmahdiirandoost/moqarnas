from django.db import models
from apps.users.models import User
from apps.projects.models import Project


class ContractorProfile(models.Model):
    class VettingStatus(models.TextChoices):
        PENDING = 'pending', 'Pending Review'
        APPROVED = 'approved', 'Approved'
        SUSPENDED = 'suspended', 'Suspended'
        REJECTED = 'rejected', 'Rejected'

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='contractor_profile')
    company_name = models.CharField(max_length=200, blank=True)
    license_number = models.CharField(max_length=100, blank=True)
    insurance_number = models.CharField(max_length=100, blank=True)
    years_experience = models.PositiveIntegerField(default=0)
    specialties = models.JSONField(default=list, blank=True)  # ['bathroom', 'kitchen', ...]
    service_areas = models.JSONField(default=list, blank=True)  # ['New York', 'Brooklyn', ...]
    vetting_status = models.CharField(max_length=20, choices=VettingStatus.choices, default=VettingStatus.PENDING)
    vetting_notes = models.TextField(blank=True)
    portfolio_url = models.URLField(blank=True)
    average_rating = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    total_reviews = models.IntegerField(default=0)
    completed_projects = models.IntegerField(default=0)
    stripe_account_id = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'contractor_profiles'

    def __str__(self):
        return f'{self.user.full_name} — {self.company_name}'


class Bid(models.Model):
    class Status(models.TextChoices):
        DRAFT = 'draft', 'Draft'
        SUBMITTED = 'submitted', 'Submitted'
        UNDER_REVIEW = 'under_review', 'Under Review'
        ACCEPTED = 'accepted', 'Accepted'
        REJECTED = 'rejected', 'Rejected'
        WITHDRAWN = 'withdrawn', 'Withdrawn'

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='bids')
    contractor = models.ForeignKey(User, on_delete=models.CASCADE, related_name='bids')
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT)

    # Pricing
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)
    labor_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    materials_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    contingency_percent = models.DecimalField(max_digits=5, decimal_places=2, default=10)

    # Timeline
    estimated_duration_days = models.PositiveIntegerField()
    proposed_start_date = models.DateField(null=True, blank=True)

    # Details
    scope_of_work = models.TextField()
    line_items = models.JSONField(default=list, blank=True)  # [{description, quantity, unit, unit_price, total}]
    exclusions = models.TextField(blank=True)
    payment_terms = models.TextField(blank=True)
    warranty_terms = models.TextField(blank=True)
    notes = models.TextField(blank=True)

    # Platform review
    platform_reviewed = models.BooleanField(default=False)
    platform_review_notes = models.TextField(blank=True)
    ai_gap_analysis = models.JSONField(default=dict, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'bids'
        unique_together = ['project', 'contractor']
        ordering = ['-created_at']

    def __str__(self):
        return f'Bid by {self.contractor.full_name} on {self.project.title}'


class ContractorReview(models.Model):
    contractor = models.ForeignKey(User, on_delete=models.CASCADE, related_name='reviews')
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='contractor_reviews')
    reviewer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='given_reviews')
    rating = models.PositiveIntegerField()  # 1–5
    title = models.CharField(max_length=200, blank=True)
    body = models.TextField()
    quality_rating = models.PositiveIntegerField(default=5)
    communication_rating = models.PositiveIntegerField(default=5)
    timeline_rating = models.PositiveIntegerField(default=5)
    value_rating = models.PositiveIntegerField(default=5)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'contractor_reviews'
        unique_together = ['contractor', 'project', 'reviewer']
