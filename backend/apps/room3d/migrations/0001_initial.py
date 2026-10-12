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
            name='FurnitureItem',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('name', models.CharField(max_length=200)),
                ('category', models.CharField(choices=[('sofa','Sofa / Seating'),('bed','Bed'),('table','Table / Desk'),('chair','Chair'),('storage','Storage / Wardrobe'),('lighting','Lighting'),('rug','Rug'),('plant','Plants / Decor'),('bathtub','Bathtub'),('shower','Shower'),('sink','Sink / Basin'),('toilet','Toilet'),('kitchen_unit','Kitchen Unit'),('appliance','Appliance'),('flooring','Flooring'),('wall','Wall Finish'),('window','Window / Curtain'),('other','Other')], max_length=30)),
                ('style', models.CharField(blank=True, choices=[('modern','Modern'),('traditional','Traditional'),('minimalist','Minimalist'),('industrial','Industrial'),('scandinavian','Scandinavian'),('bohemian','Bohemian'),('mid_century','Mid-Century Modern'),('japandi','Japandi')], max_length=30)),
                ('description', models.TextField(blank=True)),
                ('color', models.CharField(blank=True, max_length=100)),
                ('material', models.CharField(blank=True, max_length=200)),
                ('brand', models.CharField(blank=True, max_length=100)),
                ('width_cm', models.DecimalField(blank=True, decimal_places=1, max_digits=8, null=True)),
                ('depth_cm', models.DecimalField(blank=True, decimal_places=1, max_digits=8, null=True)),
                ('height_cm', models.DecimalField(blank=True, decimal_places=1, max_digits=8, null=True)),
                ('geometry_type', models.CharField(default='box', max_length=50)),
                ('color_hex', models.CharField(default='#8B7355', max_length=7)),
                ('price_estimate', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('image_url', models.URLField(blank=True)),
                ('thumbnail_url', models.URLField(blank=True)),
                ('is_active', models.BooleanField(default=True)),
                ('sort_order', models.IntegerField(default=0)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
            ],
            options={'db_table': 'furniture_items', 'ordering': ['category', 'sort_order', 'name']},
        ),
        migrations.CreateModel(
            name='RoomDesign3D',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('name', models.CharField(default='My Room Design', max_length=200)),
                ('room_type', models.CharField(blank=True, max_length=50)),
                ('room_shape', models.CharField(choices=[('rectangular','Rectangular'),('l_shape','L-Shape'),('square','Square'),('open_plan','Open Plan')], default='rectangular', max_length=20)),
                ('room_width_m', models.DecimalField(decimal_places=2, default=4.0, max_digits=6)),
                ('room_length_m', models.DecimalField(decimal_places=2, default=5.0, max_digits=6)),
                ('room_height_m', models.DecimalField(decimal_places=2, default=2.7, max_digits=6)),
                ('wall_color', models.CharField(default='#F5F0EB', max_length=7)),
                ('floor_color', models.CharField(default='#C4A882', max_length=7)),
                ('floor_material', models.CharField(default='Hardwood', max_length=100)),
                ('layout_json', models.JSONField(default=list)),
                ('style_description', models.TextField(blank=True)),
                ('lighting_mood', models.CharField(blank=True, max_length=100)),
                ('status', models.CharField(choices=[('draft','Draft'),('rendered','AI Rendered'),('saved','Saved to Project')], default='draft', max_length=20)),
                ('ai_image_prompt', models.TextField(blank=True)),
                ('ai_description', models.TextField(blank=True)),
                ('rendered_image_url', models.URLField(blank=True)),
                ('render_engine', models.CharField(blank=True, max_length=50)),
                ('tokens_used', models.IntegerField(default=0)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='room_designs_3d', to=settings.AUTH_USER_MODEL)),
                ('project', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='room_designs_3d', to='projects.project')),
            ],
            options={'db_table': 'room_designs_3d', 'ordering': ['-updated_at']},
        ),
        migrations.CreateModel(
            name='RoomDesignItem',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('pos_x', models.DecimalField(decimal_places=3, default=1.0, max_digits=6)),
                ('pos_y', models.DecimalField(decimal_places=3, default=0.0, max_digits=6)),
                ('pos_z', models.DecimalField(decimal_places=3, default=1.0, max_digits=6)),
                ('rotation_y', models.DecimalField(decimal_places=3, default=0.0, max_digits=6)),
                ('scale', models.DecimalField(decimal_places=2, default=1.0, max_digits=4)),
                ('custom_label', models.CharField(blank=True, max_length=100)),
                ('custom_color_hex', models.CharField(blank=True, max_length=7)),
                ('added_at', models.DateTimeField(auto_now_add=True)),
                ('design', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='placed_items', to='room3d.roomdesign3d')),
                ('furniture', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to='room3d.furnitureitem')),
            ],
            options={'db_table': 'room_design_items', 'ordering': ['added_at']},
        ),
    ]
