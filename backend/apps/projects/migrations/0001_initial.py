from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='Project',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('title', models.CharField(max_length=200)),
                ('description', models.TextField(blank=True)),
                ('room_type', models.CharField(choices=[('bathroom','Bathroom'),('kitchen','Kitchen'),('bedroom','Bedroom'),('living_room','Living Room'),('full_home','Full Home'),('basement','Basement'),('other','Other')], max_length=30)),
                ('status', models.CharField(choices=[('draft','Draft'),('design_pending','Design Pending'),('design_approved','Design Approved'),('bidding','Bidding'),('contractor_selected','Contractor Selected'),('in_progress','In Progress'),('completed','Completed'),('cancelled','Cancelled')], default='draft', max_length=30)),
                ('style_preference', models.CharField(blank=True, max_length=30)),
                ('address', models.TextField()),
                ('city', models.CharField(max_length=100)),
                ('zip_code', models.CharField(max_length=20)),
                ('room_length_ft', models.DecimalField(blank=True, decimal_places=2, max_digits=6, null=True)),
                ('room_width_ft', models.DecimalField(blank=True, decimal_places=2, max_digits=6, null=True)),
                ('ceiling_height_ft', models.DecimalField(blank=True, decimal_places=2, max_digits=6, null=True)),
                ('budget_min', models.DecimalField(decimal_places=2, max_digits=12)),
                ('budget_max', models.DecimalField(decimal_places=2, max_digits=12)),
                ('desired_start_date', models.DateField(blank=True, null=True)),
                ('desired_end_date', models.DateField(blank=True, null=True)),
                ('quiz_answers', models.JSONField(blank=True, default=dict)),
                ('must_haves', models.TextField(blank=True)),
                ('deal_breakers', models.TextField(blank=True)),
                ('compatibility_score', models.IntegerField(blank=True, null=True)),
                ('compatibility_report', models.JSONField(blank=True, default=dict)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('client', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='projects', to=settings.AUTH_USER_MODEL)),
                ('selected_contractor', models.ForeignKey(blank=True, limit_choices_to={'role': 'contractor'}, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='contracted_projects', to=settings.AUTH_USER_MODEL)),
            ],
            options={'db_table': 'projects', 'ordering': ['-created_at']},
        ),
        migrations.CreateModel(
            name='ProjectPhoto',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('image', models.ImageField(upload_to='project_photos/')),
                ('photo_type', models.CharField(choices=[('before','Before'),('inspiration','Inspiration'),('progress','Progress'),('after','After'),('floor_plan','Floor Plan')], default='before', max_length=20)),
                ('caption', models.CharField(blank=True, max_length=300)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('project', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='photos', to='projects.project')),
                ('uploaded_by', models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, to=settings.AUTH_USER_MODEL)),
            ],
            options={'db_table': 'project_photos', 'ordering': ['created_at']},
        ),
        migrations.CreateModel(
            name='Milestone',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('title', models.CharField(max_length=200)),
                ('description', models.TextField()),
                ('order', models.PositiveIntegerField(default=0)),
                ('status', models.CharField(choices=[('pending','Pending'),('in_progress','In Progress'),('submitted','Submitted for Review'),('approved','Approved'),('rejected','Rejected')], default='pending', max_length=20)),
                ('amount', models.DecimalField(decimal_places=2, max_digits=12)),
                ('due_date', models.DateField(blank=True, null=True)),
                ('completed_date', models.DateField(blank=True, null=True)),
                ('contractor_notes', models.TextField(blank=True)),
                ('client_feedback', models.TextField(blank=True)),
                ('payment_released', models.BooleanField(default=False)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('project', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='milestones', to='projects.project')),
            ],
            options={'db_table': 'milestones', 'ordering': ['order']},
        ),
        migrations.CreateModel(
            name='ChangeOrder',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('title', models.CharField(max_length=200)),
                ('description', models.TextField()),
                ('cost_impact', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('timeline_impact_days', models.IntegerField(default=0)),
                ('status', models.CharField(choices=[('pending','Pending Review'),('approved','Approved'),('rejected','Rejected')], default='pending', max_length=20)),
                ('admin_review_notes', models.TextField(blank=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('project', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='change_orders', to='projects.project')),
                ('requested_by', models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, to=settings.AUTH_USER_MODEL)),
            ],
            options={'db_table': 'change_orders'},
        ),
    ]
