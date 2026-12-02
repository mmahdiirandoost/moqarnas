from django.db import models
from apps.users.models import User
from apps.projects.models import Project


class AIDesignRequest(models.Model):

    class Status(models.TextChoices):
        PENDING    = 'pending',    'Pending'
        PROCESSING = 'processing', 'Processing'
        COMPLETED  = 'completed',  'Completed'
        FAILED     = 'failed',     'Failed'

    class DesignType(models.TextChoices):
        INTERIOR = 'interior', 'Interior Design'
        EXTERIOR = 'exterior', 'Exterior Design'
        FLOOR    = 'floor',    'Floor Plan Design'

    class RoomType(models.TextChoices):
        # Interior
        BATHROOM    = 'bathroom',    'Bathroom'
        KITCHEN     = 'kitchen',     'Kitchen'
        BEDROOM     = 'bedroom',     'Bedroom'
        LIVING_ROOM = 'living_room', 'Living Room'
        DINING_ROOM = 'dining_room', 'Dining Room'
        HOME_OFFICE = 'home_office', 'Home Office'
        BASEMENT    = 'basement',    'Basement'
        FULL_HOME   = 'full_home',   'Full Home'
        # Exterior
        HOUSE_FACADE   = 'house_facade',   'House Facade'
        GARDEN         = 'garden',         'Garden / Landscaping'
        DRIVEWAY       = 'driveway',       'Driveway & Entry'
        OUTDOOR_LIVING = 'outdoor_living', 'Outdoor Living Area'
        BALCONY        = 'balcony',        'Balcony / Terrace'
        POOL_AREA      = 'pool_area',      'Pool Area'
        ROOFTOP        = 'rooftop',        'Rooftop Garden'
        # Floor
        OPEN_PLAN      = 'open_plan',      'Open Plan Layout'
        BEDROOM_LAYOUT = 'bedroom_layout', 'Bedroom Floor Plan'
        KITCHEN_LAYOUT = 'kitchen_layout', 'Kitchen Floor Plan'
        OFFICE_LAYOUT  = 'office_layout',  'Office Floor Plan'
        FULL_FLOOR     = 'full_floor',     'Full Floor Plan'

    user    = models.ForeignKey(User, on_delete=models.CASCADE, related_name='ai_requests')
    project = models.ForeignKey(Project, on_delete=models.SET_NULL, null=True, blank=True, related_name='ai_requests')

    # ── What kind of design ───────────────────────────────────────────
    design_type = models.CharField(max_length=20, choices=DesignType.choices, default=DesignType.INTERIOR)
    room_type   = models.CharField(max_length=30, choices=RoomType.choices)

    # ── User input ───────────────────────────────────────────────────
    user_idea           = models.TextField()
    style               = models.CharField(max_length=100, blank=True)
    color_palette       = models.CharField(max_length=200, blank=True)
    budget_range        = models.CharField(max_length=100, blank=True)
    room_dimensions     = models.CharField(max_length=100, blank=True)
    special_requirements = models.TextField(blank=True)

    # ── AI Output ────────────────────────────────────────────────────
    status              = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    generated_description = models.TextField(blank=True)
    design_concept      = models.TextField(blank=True)
    materials_suggestions = models.JSONField(default=list, blank=True)
    color_scheme        = models.JSONField(default=dict, blank=True)
    estimated_cost_breakdown = models.JSONField(default=dict, blank=True)
    image_prompt        = models.TextField(blank=True)
    generated_images    = models.JSONField(default=list, blank=True)
    compatibility_notes = models.TextField(blank=True)
    shopping_list       = models.JSONField(default=list, blank=True)
    contractor_brief    = models.TextField(blank=True)

    error_message = models.TextField(blank=True)
    tokens_used   = models.IntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'ai_design_requests'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.design_type} / {self.room_type} by {self.user.full_name}'


class SavedAIDesign(models.Model):
    user       = models.ForeignKey(User, on_delete=models.CASCADE, related_name='saved_designs')
    ai_request = models.ForeignKey(AIDesignRequest, on_delete=models.CASCADE, related_name='saves')
    project    = models.ForeignKey(Project, on_delete=models.SET_NULL, null=True, blank=True, related_name='saved_ai_designs')
    title      = models.CharField(max_length=200, blank=True)
    notes      = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'saved_ai_designs'


def floor_plan_upload_path(instance, filename):
    import uuid
    ext = filename.rsplit('.', 1)[-1].lower() if '.' in filename else 'png'
    return f'floor_plans/{instance.user_id}/{uuid.uuid4().hex}.{ext}'


class FloorPlanDesign(models.Model):
    """
    Two-step floor plan flow.
      Step 1: user uploads a plan image -> OpenAI (vision) reads it  -> `analysis`
      Step 2: user describes what they want -> OpenAI generates      -> `result`
    """

    class Status(models.TextChoices):
        ANALYZED  = 'analyzed',  'Plan analyzed'
        GENERATED = 'generated', 'New plan generated'

    user    = models.ForeignKey(User, on_delete=models.CASCADE, related_name='floor_plans')
    project = models.ForeignKey(Project, on_delete=models.SET_NULL, null=True, blank=True, related_name='floor_plans')
    name    = models.CharField(max_length=200, blank=True)

    # Step 1
    original_image = models.ImageField(upload_to=floor_plan_upload_path)
    analysis       = models.JSONField(default=dict, blank=True)

    # Step 2
    description    = models.TextField(blank=True)
    style          = models.CharField(max_length=100, blank=True)
    must_haves     = models.TextField(blank=True)
    budget_range   = models.CharField(max_length=100, blank=True)
    keep_structure = models.BooleanField(default=True)
    result         = models.JSONField(default=dict, blank=True)

    status      = models.CharField(max_length=20, choices=Status.choices, default=Status.ANALYZED)
    tokens_used = models.IntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'floor_plan_designs'
        ordering = ['-created_at']

    def __str__(self):
        return self.name or f'Floor plan #{self.pk}'
