from django.core.management.base import BaseCommand
from apps.room3d.models import FurnitureItem
from apps.room3d.seed_data import SEED_FURNITURE


class Command(BaseCommand):
    help = 'Seed the furniture catalogue with default items for the 3D Room Designer'

    def add_arguments(self, parser):
        parser.add_argument(
            '--clear',
            action='store_true',
            help='Clear all existing furniture items before seeding',
        )

    def handle(self, *args, **options):
        if options['clear']:
            count = FurnitureItem.objects.count()
            FurnitureItem.objects.all().delete()
            self.stdout.write(self.style.WARNING(f'Cleared {count} existing furniture items.'))

        created_count = 0
        updated_count = 0

        for item_data in SEED_FURNITURE:
            obj, created = FurnitureItem.objects.update_or_create(
                name=item_data['name'],
                category=item_data['category'],
                defaults=item_data,
            )
            if created:
                created_count += 1
            else:
                updated_count += 1

        total = FurnitureItem.objects.count()
        self.stdout.write(
            self.style.SUCCESS(
                f'✓ Furniture catalogue seeded: {created_count} created, '
                f'{updated_count} updated, {total} total items.'
            )
        )
