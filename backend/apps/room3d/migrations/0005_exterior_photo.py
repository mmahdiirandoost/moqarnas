from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('room3d', '0004_design_board_proposal'),
    ]

    operations = [
        migrations.AddField(model_name='exteriordesign3d', name='photo', field=models.TextField(blank=True)),
    ]
