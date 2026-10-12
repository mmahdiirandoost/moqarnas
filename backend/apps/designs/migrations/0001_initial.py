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
            name='DesignPackage',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('title', models.CharField(max_length=200)),
                ('description', models.TextField()),
                ('status', models.CharField(choices=[('draft','Draft'),('published','Published'),('client_review','Awaiting Client Review'),('approved','Approved by Client'),('rejected','Rejected'),('revision_requested','Revision Requested')], default='draft', max_length=30)),
                ('compatibility_score', models.IntegerField(default=0)),
                ('compatibility_notes', models.TextField(blank=True)),
                ('is_buildable', models.BooleanField(default=True)),
                ('flagged_issues', models.JSONField(blank=True, default=list)),
                ('estimated_cost_min', models.DecimalField(blank=True, decimal_places=2, max_digits=12, null=True)),
                ('estimated_cost_max', models.DecimalField(blank=True, decimal_places=2, max_digits=12, null=True)),
                ('materials_list', models.JSONField(blank=True, default=list)),
                ('floor_plan_2d', models.FileField(blank=True, null=True, upload_to='designs/floor_plans/')),
                ('mood_board', models.ImageField(blank=True, null=True, upload_to='designs/mood_boards/')),
                ('client_feedback', models.TextField(blank=True)),
                ('revision_notes', models.TextField(blank=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('project', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='design_packages', to='projects.project')),
                ('designer', models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='design_packages', to=settings.AUTH_USER_MODEL)),
            ],
            options={'db_table': 'design_packages', 'ordering': ['-created_at']},
        ),
        migrations.CreateModel(
            name='DesignImage',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('image', models.ImageField(upload_to='designs/images/')),
                ('image_url', models.URLField(blank=True)),
                ('image_type', models.CharField(choices=[('render_3d','3D Render'),('mood_board','Mood Board'),('material_sample','Material Sample'),('floor_plan','Floor Plan'),('ai_generated','AI Generated')], default='render_3d', max_length=20)),
                ('caption', models.CharField(blank=True, max_length=300)),
                ('is_primary', models.BooleanField(default=False)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('design', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='images', to='designs.designpackage')),
            ],
            options={'db_table': 'design_images', 'ordering': ['-is_primary', 'created_at']},
        ),
        migrations.CreateModel(
            name='DesignMaterial',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('name', models.CharField(max_length=200)),
                ('category', models.CharField(max_length=100)),
                ('brand', models.CharField(blank=True, max_length=100)),
                ('sku', models.CharField(blank=True, max_length=100)),
                ('unit_cost', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('quantity', models.DecimalField(decimal_places=2, default=1, max_digits=10)),
                ('unit', models.CharField(blank=True, max_length=50)),
                ('notes', models.TextField(blank=True)),
                ('image_url', models.URLField(blank=True)),
                ('design', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='design_materials', to='designs.designpackage')),
            ],
            options={'db_table': 'design_materials'},
        ),
    ]
