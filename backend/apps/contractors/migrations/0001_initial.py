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
            name='ContractorProfile',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('company_name', models.CharField(blank=True, max_length=200)),
                ('license_number', models.CharField(blank=True, max_length=100)),
                ('insurance_number', models.CharField(blank=True, max_length=100)),
                ('years_experience', models.PositiveIntegerField(default=0)),
                ('specialties', models.JSONField(blank=True, default=list)),
                ('service_areas', models.JSONField(blank=True, default=list)),
                ('vetting_status', models.CharField(choices=[('pending','Pending Review'),('approved','Approved'),('suspended','Suspended'),('rejected','Rejected')], default='pending', max_length=20)),
                ('vetting_notes', models.TextField(blank=True)),
                ('portfolio_url', models.URLField(blank=True)),
                ('average_rating', models.DecimalField(decimal_places=2, default=0, max_digits=3)),
                ('total_reviews', models.IntegerField(default=0)),
                ('completed_projects', models.IntegerField(default=0)),
                ('stripe_account_id', models.CharField(blank=True, max_length=200)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('user', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='contractor_profile', to=settings.AUTH_USER_MODEL)),
            ],
            options={'db_table': 'contractor_profiles'},
        ),
        migrations.CreateModel(
            name='Bid',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('status', models.CharField(choices=[('draft','Draft'),('submitted','Submitted'),('under_review','Under Review'),('accepted','Accepted'),('rejected','Rejected'),('withdrawn','Withdrawn')], default='draft', max_length=20)),
                ('total_amount', models.DecimalField(decimal_places=2, max_digits=12)),
                ('labor_cost', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('materials_cost', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('contingency_percent', models.DecimalField(decimal_places=2, default=10, max_digits=5)),
                ('estimated_duration_days', models.PositiveIntegerField()),
                ('proposed_start_date', models.DateField(blank=True, null=True)),
                ('scope_of_work', models.TextField()),
                ('line_items', models.JSONField(blank=True, default=list)),
                ('exclusions', models.TextField(blank=True)),
                ('payment_terms', models.TextField(blank=True)),
                ('warranty_terms', models.TextField(blank=True)),
                ('notes', models.TextField(blank=True)),
                ('platform_reviewed', models.BooleanField(default=False)),
                ('platform_review_notes', models.TextField(blank=True)),
                ('ai_gap_analysis', models.JSONField(blank=True, default=dict)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('project', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='bids', to='projects.project')),
                ('contractor', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='bids', to=settings.AUTH_USER_MODEL)),
            ],
            options={'db_table': 'bids', 'ordering': ['-created_at'], 'unique_together': {('project', 'contractor')}},
        ),
        migrations.CreateModel(
            name='ContractorReview',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('rating', models.PositiveIntegerField()),
                ('title', models.CharField(blank=True, max_length=200)),
                ('body', models.TextField()),
                ('quality_rating', models.PositiveIntegerField(default=5)),
                ('communication_rating', models.PositiveIntegerField(default=5)),
                ('timeline_rating', models.PositiveIntegerField(default=5)),
                ('value_rating', models.PositiveIntegerField(default=5)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('contractor', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='reviews', to=settings.AUTH_USER_MODEL)),
                ('project', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='contractor_reviews', to='projects.project')),
                ('reviewer', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='given_reviews', to=settings.AUTH_USER_MODEL)),
            ],
            options={'db_table': 'contractor_reviews', 'unique_together': {('contractor', 'project', 'reviewer')}},
        ),
    ]
