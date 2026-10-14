import apps.ai_design.models
import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('ai_design', '0002_add_design_type'),
        ('projects', '0001_initial'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='FloorPlanDesign',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(blank=True, max_length=200)),
                ('original_image', models.ImageField(upload_to=apps.ai_design.models.floor_plan_upload_path)),
                ('analysis', models.JSONField(blank=True, default=dict)),
                ('description', models.TextField(blank=True)),
                ('style', models.CharField(blank=True, max_length=100)),
                ('must_haves', models.TextField(blank=True)),
                ('budget_range', models.CharField(blank=True, max_length=100)),
                ('keep_structure', models.BooleanField(default=True)),
                ('result', models.JSONField(blank=True, default=dict)),
                ('status', models.CharField(choices=[('analyzed', 'Plan analyzed'), ('generated', 'New plan generated')], default='analyzed', max_length=20)),
                ('tokens_used', models.IntegerField(default=0)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('project', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='floor_plans', to='projects.project')),
                ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='floor_plans', to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'db_table': 'floor_plan_designs',
                'ordering': ['-created_at'],
            },
        ),
    ]
