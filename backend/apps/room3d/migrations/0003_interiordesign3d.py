import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('room3d', '0002_exteriordesign3d'),
        ('projects', '0001_initial'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='InteriorDesign3D',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(default='My interior', max_length=200)),
                ('rooms', models.JSONField(default=list)),
                ('price_overrides', models.JSONField(blank=True, default=dict)),
                ('thumbnail', models.TextField(blank=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('project', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='interior_designs_3d', to='projects.project')),
                ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='interior_designs_3d', to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'db_table': 'interior_designs_3d',
                'ordering': ['-updated_at'],
            },
        ),
    ]
