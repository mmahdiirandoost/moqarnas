"""Populate a local development database with a fictional renovation portfolio."""

import base64
from datetime import timedelta
from io import BytesIO
from os import environ
from secrets import token_urlsafe

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone
from PIL import Image, ImageDraw

from apps.ai_design.models import AIDesignRequest, FloorPlanDesign, SavedAIDesign
from apps.contractors.models import Bid, ContractorProfile, ContractorReview
from apps.designs.models import DesignImage, DesignMaterial, DesignPackage
from apps.payments.models import Payment
from apps.projects.models import ChangeOrder, Milestone, Project, ProjectPhoto
from apps.room3d.models import ExteriorDesign3D, FurnitureItem, InteriorDesign3D, RoomDesign3D, RoomDesignItem
from apps.room3d.serializers import ExteriorParamsSerializer, InteriorRoomSerializer
from apps.users.models import User


DOMAIN = 'renovate-demo.example'
FLOOR_PLAN_PATH = 'demo-data/oak-house-plan.png'


def sample_floor_plan():
    canvas = Image.new('RGB', (760, 440), '#f5f2eb')
    draw = ImageDraw.Draw(canvas)
    draw.rectangle((48, 66, 712, 356), fill='#e4d4bb', outline='#36332c', width=6)
    draw.rectangle((402, 72, 706, 350), fill='#d8e0d1')
    draw.line((400, 68, 400, 220), fill='#36332c', width=6)
    draw.line((400, 280, 400, 354), fill='#36332c', width=6)
    draw.arc((400, 220, 520, 340), 180, 270, fill='#36332c', width=2)
    draw.rectangle((80, 94, 250, 144), fill='#ab805d', outline='#36332c', width=2)
    draw.rectangle((572, 90, 678, 155), fill='#b4bcae', outline='#36332c', width=2)
    draw.text((48, 22), 'OAK HOUSE | DEMO FLOOR PLAN', fill='#36332c', font_size=23)
    draw.text((110, 186), 'LIVING ROOM - 5.4 x 4.5 m', fill='#36332c', font_size=16)
    draw.text((464, 186), 'KITCHEN - 4.8 x 4.5 m', fill='#36332c', font_size=16)
    draw.text((48, 383), 'Fictional project / for testing', fill='#575249', font_size=16)
    image = BytesIO()
    canvas.save(image, format='PNG')
    return image.getvalue()


def demo_user(key, first_name, last_name, role, password):
    email = f'{key}@{DOMAIN}'
    username = f'renovate_demo_{key}'
    existing = User.objects.filter(email=email).first()
    if existing:
        if existing.username != username or existing.role != role:
            raise CommandError(f'Demo account collision: {email}.')
        return existing
    if User.objects.filter(username=username).exists():
        raise CommandError(f'Demo username already in use: {username}.')
    return User.objects.create_user(
        username=username, email=email, first_name=first_name, last_name=last_name,
        role=role, password=password, location='Portland, OR',
        is_staff=role == User.Role.ADMIN, is_superuser=role == User.Role.ADMIN,
    )


def demo_project(client, title, room_type, status, **details):
    return Project.objects.get_or_create(
        client=client, title=f'[Demo] {title}',
        defaults={
            'description': 'Fictional renovation project for exploring Renovate.',
            'room_type': room_type, 'status': status, 'style_preference': 'modern',
            'address': '100 Example Lane', 'city': 'Portland', 'zip_code': '97201',
            'room_length_ft': 18, 'room_width_ft': 15, 'ceiling_height_ft': 9,
            'budget_min': 18000, 'budget_max': 30000,
            'must_haves': 'Keep existing windows and allow for easy maintenance.',
            **details,
        },
    )[0]


def studio_designs(client, project, image, thumbnail):
    rooms = InteriorRoomSerializer(data=[
        {
            'id': 'demo-living', 'name': 'Oak living room', 'type': 'living',
            'params': {'width': 5.4, 'length': 4.5, 'windowsBack': 2},
            'plan': {'x': 0, 'z': 0},
            'furniture': [
                {'uid': 'demo-sofa', 'item': 'sofa_3', 'x': 0, 'z': -1.6},
                {'uid': 'demo-coffee', 'item': 'coffee_table', 'x': 0, 'z': -0.25},
                {'uid': 'demo-armchair', 'item': 'armchair', 'x': -1.7, 'z': 0.2, 'rot': 90},
            ],
        },
        {
            'id': 'demo-kitchen', 'name': 'Oak kitchen', 'type': 'kitchen',
            'params': {'width': 4.8, 'length': 4.5, 'doorWall': 'front', 'windowsBack': 1},
            'plan': {'x': 5.4, 'z': 0},
            'furniture': [{'uid': 'demo-dining', 'item': 'round_table', 'x': 0, 'z': 0.65}],
        },
    ], many=True)
    rooms.is_valid(raise_exception=True)
    palette = ['#e4d4bb', '#ab805d', '#d8e0d1']
    board = {
        'moodboard': {'palette': palette, 'images': [thumbnail], 'notes': 'Oak, warm linen and sage green.'},
        'custom_items': [{'id': 'demo-sconce', 'name': 'Brass wall sconce', 'qty': 2, 'unit': 'pc', 'unit_price': 95}],
    }
    interior, _ = InteriorDesign3D.objects.get_or_create(
        user=client, project=project, name='[Demo] Oak House Interior',
        defaults={
            'rooms': rooms.validated_data, 'board': board, 'thumbnail': thumbnail,
            'share_token': token_urlsafe(24),
            'brief': {'source': 'demo', 'style': 'Warm modern', 'palette': palette},
            'connections': [{'id': 'demo-opening', 'a': 'demo-living', 'b': 'demo-kitchen', 'kind': 'opening', 'offset': 0}],
        },
    )
    exterior = ExteriorParamsSerializer(data={'width': 11, 'depth': 9, 'timeOfDay': 16})
    exterior.is_valid(raise_exception=True)
    ExteriorDesign3D.objects.get_or_create(
        user=client, project=project, name='[Demo] Oak House Exterior',
        defaults={'params': exterior.validated_data, 'board': board, 'brief': {'style': 'Modern cottage'}},
    )
    legacy, _ = RoomDesign3D.objects.get_or_create(
        user=client, project=project, name='[Demo] Oak Lounge Layout',
        defaults={'room_type': 'living_room', 'style_description': 'Warm modern lounge'},
    )
    furniture = FurnitureItem.objects.filter(is_active=True, category=FurnitureItem.Category.SOFA).first()
    if furniture:
        RoomDesignItem.objects.get_or_create(design=legacy, custom_label='Demo seating', defaults={'furniture': furniture})

    analysis = {
        'overall': {'width_m': 10.2, 'length_m': 4.5, 'total_area_m2': 45.9, 'scale_confidence': 'high'},
        'rooms': [
            {'id': 'living', 'name': 'Living room', 'type': 'living', 'w': 5.4, 'h': 4.5, 'area_m2': 24.3, 'x': 0, 'y': 0},
            {'id': 'kitchen', 'name': 'Kitchen', 'type': 'kitchen', 'w': 4.8, 'h': 4.5, 'area_m2': 21.6, 'x': 5.4, 'y': 0},
        ],
        'openings': [{'kind': 'door', 'x': 5.4, 'y': 2.4, 'length': 0.9, 'orientation': 'vertical'}],
    }
    FloorPlanDesign.objects.get_or_create(
        user=client, project=project, name='[Demo] Oak House Floor Plan',
        defaults={
            'original_image': image, 'analysis': analysis, 'status': FloorPlanDesign.Status.GENERATED,
            'description': 'Keep the two rooms and widen the kitchen opening.',
            'result': {
                'title': 'Oak House with a wider kitchen opening',
                'summary': 'Wider opening and a more usable seating area.',
                'plan': {
                    **analysis['overall'], 'rooms': analysis['rooms'],
                    'openings': [{**analysis['openings'][0], 'kind': 'opening', 'length': 1.5}],
                },
            },
        },
    )
    for kind, room, idea in (
        ('interior', 'living_room', 'Warm oak living room'),
        ('exterior', 'house_facade', 'Modern cottage facade with a sheltered entry'),
        ('floor', 'open_plan', 'Improve the connection between kitchen and living room'),
    ):
        request, _ = AIDesignRequest.objects.get_or_create(
            user=client, project=project, design_type=kind, user_idea=f'[Demo] {idea}',
            defaults={
                'room_type': room, 'style': 'Warm modern', 'status': AIDesignRequest.Status.COMPLETED,
                'generated_description': f'{idea}. Use muted natural colours and durable finishes.',
                'design_concept': idea, 'contractor_brief': 'Verify opening dimensions and existing finishes on site.',
                'color_scheme': {'primary': palette[0], 'secondary': palette[1], 'accent': palette[2]},
            },
        )
        SavedAIDesign.objects.get_or_create(user=client, ai_request=request, defaults={'project': project, 'title': idea})
    return interior


class Command(BaseCommand):
    help = 'Load fictional accounts and a complete renovation portfolio into a DEBUG development database.'

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError('Demo data can only be loaded with DEBUG enabled.')
        password = environ.get('DEMO_PASSWORD', '')
        admin_password = environ.get('DEMO_ADMIN_PASSWORD', '')
        if len(password) < 14 or len(admin_password) < 14 or password == admin_password:
            raise CommandError('Set distinct DEMO_PASSWORD and DEMO_ADMIN_PASSWORD values of at least 14 characters each.')
        today = timezone.localdate()
        client = demo_user('client', 'Leila', 'Sample', User.Role.CLIENT, password)
        other_client = demo_user('client2', 'Daniel', 'Sample', User.Role.CLIENT, password)
        designer = demo_user('designer', 'Nora', 'Sample', User.Role.DESIGNER, password)
        contractor = demo_user('contractor', 'Sam', 'Sample', User.Role.CONTRACTOR, password)
        bidder = demo_user('contractor2', 'Mina', 'Sample', User.Role.CONTRACTOR, password)
        demo_user('admin', 'Avery', 'Sample', User.Role.ADMIN, admin_password)
        for user, company, rating in ((contractor, 'Oakline Renovations', '4.80'), (bidder, 'Cedar Workshop', '4.60')):
            ContractorProfile.objects.get_or_create(
                user=user, defaults={
                    'company_name': company, 'years_experience': 9, 'specialties': ['kitchen', 'bathroom', 'living_room'],
                    'service_areas': ['Portland', 'Beaverton'], 'vetting_status': 'approved',
                    'average_rating': rating, 'total_reviews': 1 if user == contractor else 0,
                },
            )

        oak = demo_project(client, 'Oak House Renovation', 'full_home', 'in_progress', selected_contractor=contractor)
        cedar = demo_project(client, 'Cedar Kitchen Refresh', 'kitchen', 'bidding')
        maple = demo_project(client, 'Maple Bathroom', 'bathroom', 'completed', selected_contractor=contractor)
        demo_project(other_client, 'Birch Bedroom', 'bedroom', 'draft')
        for project, name, amount, status, released in (
            (oak, 'Site survey and preparation', 4500, 'approved', True),
            (oak, 'Cabinetry and floor installation', 9800, 'in_progress', False),
            (oak, 'Lighting and final inspection', 3800, 'pending', False),
            (maple, 'Bathroom delivery and handover', 6500, 'approved', True),
        ):
            milestone, _ = Milestone.objects.get_or_create(
                project=project, title=name, defaults={
                    'description': 'Scheduled work and client review.', 'amount': amount, 'status': status,
                    'order': project.milestones.count() + 1, 'due_date': today + timedelta(days=14),
                    'payment_released': released, 'completed_date': today if released else None,
                },
            )
            if status != 'pending':
                Payment.objects.get_or_create(
                    project=project, milestone=milestone, description=f'[Demo] {name}',
                    defaults={
                        'payer': client, 'payee': contractor, 'amount': amount, 'platform_fee': amount * 5 / 100,
                        'net_amount': amount * 95 / 100, 'status': 'released' if released else 'pending',
                    },
                )
        for project, user, status, amount in (
            (oak, contractor, 'accepted', 18100), (maple, contractor, 'accepted', 6500),
            (cedar, contractor, 'submitted', 18400), (cedar, bidder, 'under_review', 20800),
        ):
            Bid.objects.get_or_create(
                project=project, contractor=user, defaults={
                    'status': status, 'total_amount': amount, 'labor_cost': amount * 55 / 100,
                    'materials_cost': amount * 45 / 100, 'estimated_duration_days': 21,
                    'proposed_start_date': today + timedelta(days=10), 'scope_of_work': 'Preparation, installation and cleanup.',
                    'line_items': [{'description': 'Renovation package', 'quantity': 1, 'unit': 'job', 'unit_price': amount, 'total': amount}],
                },
            )
        ContractorReview.objects.get_or_create(
            contractor=contractor, project=maple, reviewer=client,
            defaults={'rating': 5, 'title': 'Smooth handover', 'body': 'The bathroom was delivered on schedule.'},
        )
        ChangeOrder.objects.get_or_create(
            project=oak, title='[Demo] Add under-cabinet lighting',
            defaults={'requested_by': contractor, 'description': 'Add a dimmable LED strip.', 'cost_impact': 420, 'timeline_impact_days': 1},
        )

        image_bytes = sample_floor_plan()
        image = FLOOR_PLAN_PATH
        if not default_storage.exists(image):
            image = default_storage.save(image, ContentFile(image_bytes))
        thumbnail = 'data:image/png;base64,' + base64.b64encode(image_bytes).decode('ascii')
        for project, status in ((oak, 'approved'), (cedar, 'client_review')):
            design, _ = DesignPackage.objects.get_or_create(
                project=project, title='[Demo] Warm Modern Design Package',
                defaults={
                    'designer': designer, 'description': 'Natural oak, matte tile and muted green accents.',
                    'status': status, 'compatibility_score': 92, 'estimated_cost_min': 18000,
                    'estimated_cost_max': 24000, 'mood_board': image,
                },
            )
            DesignMaterial.objects.get_or_create(
                design=design, name='Engineered oak', defaults={'category': 'Flooring', 'unit_cost': 63, 'quantity': 24, 'unit': 'm²'},
            )
            DesignImage.objects.get_or_create(
                design=design, caption='[Demo] Schematic floor plan',
                defaults={'image': image, 'image_type': 'floor_plan', 'is_primary': True},
            )
        ProjectPhoto.objects.get_or_create(
            project=oak, caption='[Demo] Existing floor plan',
            defaults={'uploaded_by': client, 'image': image, 'photo_type': 'floor_plan'},
        )
        interior = studio_designs(client, oak, image, thumbnail)
        self.stdout.write(self.style.SUCCESS(f'Demo portfolio ready. Project #{oak.pk}, interior design #{interior.pk}.'))
        if interior.share_token:
            self.stdout.write(f'Shared proposal token: {interior.share_token}')
