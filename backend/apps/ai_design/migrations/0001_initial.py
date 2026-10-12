from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ('projects', '0001_initial'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='AIDesignRequest',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('room_type', models.CharField(choices=[('bathroom','Bathroom'),('kitchen','Kitchen'),('bedroom','Bedroom'),('living_room','Living Room'),('dining_room','Dining Room'),('home_office','Home Office'),('basement','Basement'),('outdoor','Outdoor / Patio'),('full_home','Full Home')], max_length=30)),
                ('user_idea', models.TextField()),
                ('style', models.CharField(blank=True, max_length=100)),
                ('color_palette', models.CharField(blank=True, max_length=200)),
                ('budget_range', models.CharField(blank=True, max_length=100)),
                ('room_dimensions', models.CharField(blank=True, max_length=100)),
                ('special_requirements', models.TextField(blank=True)),
                ('status', models.CharField(choices=[('pending','Pending'),('processing','Processing'),('completed','Completed'),('failed','Failed')], default='pending', max_length=20)),
                ('generated_description', models.TextField(blank=True)),
                ('design_concept', models.TextField(blank=True)),
                ('materials_suggestions', models.JSONField(blank=True, default=list)),
                ('color_scheme', models.JSONField(blank=True, default=dict)),
                ('estimated_cost_breakdown', models.JSONField(blank=True, default=dict)),
                ('image_prompt', models.TextField(blank=True)),
                ('generated_images', models.JSONField(blank=True, default=list)),
                ('compatibility_notes', models.TextField(blank=True)),
                ('shopping_list', models.JSONField(blank=True, default=list)),
                ('contractor_brief', models.TextField(blank=True)),
                ('error_message', models.TextField(blank=True)),
                ('tokens_used', models.IntegerField(default=0)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='ai_requests', to=settings.AUTH_USER_MODEL)),
                ('project', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='ai_requests', to='projects.project')),
            ],
            options={'db_table': 'ai_design_requests', 'ordering': ['-created_at']},
        ),
        migrations.CreateModel(
            name='SavedAIDesign',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('title', models.CharField(blank=True, max_length=200)),
                ('notes', models.TextField(blank=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='saved_designs', to=settings.AUTH_USER_MODEL)),
                ('ai_request', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='saves', to='ai_design.aidesignrequest')),
                ('project', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='saved_ai_designs', to='projects.project')),
            ],
            options={'db_table': 'saved_ai_designs'},
        ),
    ]
