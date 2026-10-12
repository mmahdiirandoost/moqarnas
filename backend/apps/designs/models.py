from django.db import models
from apps.users.models import User
from apps.projects.models import Project


class DesignPackage(models.Model):
    class Status(models.TextChoices):
        DRAFT = 'draft', 'Draft'
        PUBLISHED = 'published', 'Published'
        CLIENT_REVIEW = 'client_review', 'Awaiting Client Review'
        APPROVED = 'approved', 'Approved by Client'
        REJECTED = 'rejected', 'Rejected'
        REVISION_REQUESTED = 'revision_requested', 'Revision Requested'

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='design_packages')
    designer = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='design_packages')
    title = models.CharField(max_length=200)
    description = models.TextField()
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.DRAFT)

    # Compatibility
    compatibility_score = models.IntegerField(default=0)  # 0–100
    compatibility_notes = models.TextField(blank=True)
    is_buildable = models.BooleanField(default=True)
    flagged_issues = models.JSONField(default=list, blank=True)

    # Cost estimate
    estimated_cost_min = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    estimated_cost_max = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)

    # Materials list (JSON array of {item, quantity, unit, estimated_cost})
    materials_list = models.JSONField(default=list, blank=True)

    # Files
    floor_plan_2d = models.FileField(upload_to='designs/floor_plans/', null=True, blank=True)
    mood_board = models.ImageField(upload_to='designs/mood_boards/', null=True, blank=True)

    client_feedback = models.TextField(blank=True)
    revision_notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'design_packages'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.title} — {self.project.title}'


class DesignImage(models.Model):
    class ImageType(models.TextChoices):
        RENDER_3D = 'render_3d', '3D Render'
        MOOD_BOARD = 'mood_board', 'Mood Board'
        MATERIAL_SAMPLE = 'material_sample', 'Material Sample'
        FLOOR_PLAN = 'floor_plan', 'Floor Plan'
        AI_GENERATED = 'ai_generated', 'AI Generated'

    design = models.ForeignKey(DesignPackage, on_delete=models.CASCADE, related_name='images')
    image = models.ImageField(upload_to='designs/images/')
    image_url = models.URLField(blank=True, help_text='External URL if image is hosted externally')
    image_type = models.CharField(max_length=20, choices=ImageType.choices, default=ImageType.RENDER_3D)
    caption = models.CharField(max_length=300, blank=True)
    is_primary = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'design_images'
        ordering = ['-is_primary', 'created_at']


class DesignMaterial(models.Model):
    design = models.ForeignKey(DesignPackage, on_delete=models.CASCADE, related_name='design_materials')
    name = models.CharField(max_length=200)
    category = models.CharField(max_length=100)
    brand = models.CharField(max_length=100, blank=True)
    sku = models.CharField(max_length=100, blank=True)
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    quantity = models.DecimalField(max_digits=10, decimal_places=2, default=1)
    unit = models.CharField(max_length=50, blank=True)
    notes = models.TextField(blank=True)
    image_url = models.URLField(blank=True)

    class Meta:
        db_table = 'design_materials'

    @property
    def total_cost(self):
        if self.unit_cost:
            return self.unit_cost * self.quantity
        return None
