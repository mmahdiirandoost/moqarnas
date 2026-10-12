from django.db import models
from apps.users.models import User


class Project(models.Model):
    class Status(models.TextChoices):
        DRAFT = 'draft', 'Draft'
        DESIGN_PENDING = 'design_pending', 'Design Pending'
        DESIGN_APPROVED = 'design_approved', 'Design Approved'
        BIDDING = 'bidding', 'Bidding'
        CONTRACTOR_SELECTED = 'contractor_selected', 'Contractor Selected'
        IN_PROGRESS = 'in_progress', 'In Progress'
        COMPLETED = 'completed', 'Completed'
        CANCELLED = 'cancelled', 'Cancelled'

    class RoomType(models.TextChoices):
        BATHROOM = 'bathroom', 'Bathroom'
        KITCHEN = 'kitchen', 'Kitchen'
        BEDROOM = 'bedroom', 'Bedroom'
        LIVING_ROOM = 'living_room', 'Living Room'
        FULL_HOME = 'full_home', 'Full Home'
        BASEMENT = 'basement', 'Basement'
        OTHER = 'other', 'Other'

    class StylePreference(models.TextChoices):
        MODERN = 'modern', 'Modern'
        TRADITIONAL = 'traditional', 'Traditional'
        MINIMALIST = 'minimalist', 'Minimalist'
        INDUSTRIAL = 'industrial', 'Industrial'
        SCANDINAVIAN = 'scandinavian', 'Scandinavian'
        MEDITERRANEAN = 'mediterranean', 'Mediterranean'
        ECLECTIC = 'eclectic', 'Eclectic'
        BOHEMIAN = 'bohemian', 'Bohemian'
        MID_CENTURY = 'mid_century', 'Mid-Century Modern'

    client = models.ForeignKey(User, on_delete=models.CASCADE, related_name='projects')
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    room_type = models.CharField(max_length=30, choices=RoomType.choices)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.DRAFT)
    style_preference = models.CharField(max_length=30, choices=StylePreference.choices, blank=True)
    address = models.TextField()
    city = models.CharField(max_length=100)
    zip_code = models.CharField(max_length=20)

    # Room dimensions
    room_length_ft = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    room_width_ft = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    ceiling_height_ft = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)

    # Budget
    budget_min = models.DecimalField(max_digits=12, decimal_places=2)
    budget_max = models.DecimalField(max_digits=12, decimal_places=2)

    # Timeline
    desired_start_date = models.DateField(null=True, blank=True)
    desired_end_date = models.DateField(null=True, blank=True)

    # Style quiz
    quiz_answers = models.JSONField(default=dict, blank=True)
    must_haves = models.TextField(blank=True)
    deal_breakers = models.TextField(blank=True)

    # Compatibility engine
    compatibility_score = models.IntegerField(null=True, blank=True)
    compatibility_report = models.JSONField(default=dict, blank=True)

    # Selected contractor + design
    selected_contractor = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='contracted_projects', limit_choices_to={'role': 'contractor'}
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'projects'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.title} — {self.client.full_name}'


class ProjectPhoto(models.Model):
    class PhotoType(models.TextChoices):
        BEFORE = 'before', 'Before'
        INSPIRATION = 'inspiration', 'Inspiration'
        PROGRESS = 'progress', 'Progress'
        AFTER = 'after', 'After'
        FLOOR_PLAN = 'floor_plan', 'Floor Plan'

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='photos')
    uploaded_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    image = models.ImageField(upload_to='project_photos/')
    photo_type = models.CharField(max_length=20, choices=PhotoType.choices, default=PhotoType.BEFORE)
    caption = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'project_photos'
        ordering = ['created_at']


class Milestone(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        IN_PROGRESS = 'in_progress', 'In Progress'
        SUBMITTED = 'submitted', 'Submitted for Review'
        APPROVED = 'approved', 'Approved'
        REJECTED = 'rejected', 'Rejected'

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='milestones')
    title = models.CharField(max_length=200)
    description = models.TextField()
    order = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    due_date = models.DateField(null=True, blank=True)
    completed_date = models.DateField(null=True, blank=True)
    contractor_notes = models.TextField(blank=True)
    client_feedback = models.TextField(blank=True)
    payment_released = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'milestones'
        ordering = ['order']

    def __str__(self):
        return f'{self.project.title} → {self.title}'


class ChangeOrder(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending Review'
        APPROVED = 'approved', 'Approved'
        REJECTED = 'rejected', 'Rejected'

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='change_orders')
    requested_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    title = models.CharField(max_length=200)
    description = models.TextField()
    cost_impact = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    timeline_impact_days = models.IntegerField(default=0)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    admin_review_notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'change_orders'
