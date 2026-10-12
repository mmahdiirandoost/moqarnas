from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('ai_design', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='aidesignrequest',
            name='design_type',
            field=models.CharField(
                choices=[('interior','Interior Design'),('exterior','Exterior Design'),('floor','Floor Plan Design')],
                default='interior',
                max_length=20,
            ),
        ),
        migrations.AlterField(
            model_name='aidesignrequest',
            name='room_type',
            field=models.CharField(
                choices=[
                    ('bathroom','Bathroom'),('kitchen','Kitchen'),('bedroom','Bedroom'),
                    ('living_room','Living Room'),('dining_room','Dining Room'),
                    ('home_office','Home Office'),('basement','Basement'),('full_home','Full Home'),
                    ('house_facade','House Facade'),('garden','Garden / Landscaping'),
                    ('driveway','Driveway & Entry'),('outdoor_living','Outdoor Living Area'),
                    ('balcony','Balcony / Terrace'),('pool_area','Pool Area'),('rooftop','Rooftop Garden'),
                    ('open_plan','Open Plan Layout'),('bedroom_layout','Bedroom Floor Plan'),
                    ('kitchen_layout','Kitchen Floor Plan'),('office_layout','Office Floor Plan'),
                    ('full_floor','Full Floor Plan'),
                ],
                max_length=30,
            ),
        ),
    ]
