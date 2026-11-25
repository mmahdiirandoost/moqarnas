from django.db import migrations, models


def board_fields(model):
    return [
        migrations.AddField(model_name=model, name='board', field=models.JSONField(blank=True, default=dict)),
        migrations.AddField(model_name=model, name='brief', field=models.JSONField(blank=True, default=dict)),
        migrations.AddField(model_name=model, name='share_token', field=models.CharField(blank=True, max_length=48, null=True, unique=True)),
        migrations.AddField(model_name=model, name='approval', field=models.JSONField(blank=True, default=dict)),
    ]


class Migration(migrations.Migration):

    dependencies = [
        ('room3d', '0003_interiordesign3d'),
    ]

    operations = [
        migrations.AddField(model_name='interiordesign3d', name='connections', field=models.JSONField(blank=True, default=list)),
        *board_fields('interiordesign3d'),
        *board_fields('exteriordesign3d'),
    ]
