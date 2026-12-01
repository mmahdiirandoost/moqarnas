from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from apps.projects.models import Project
from .models import ExteriorDesign3D

User = get_user_model()
URL = '/api/room3d/exterior/'

MATERIALS = {
    'walls': {'material': 'brick_red', 'tint': ''},
    'roof': {'material': 'shingle_asphalt', 'tint': '#444444'},
}


def make_user(n):
    return User.objects.create_user(username=f'u{n}', email=f'u{n}@x.com', password='pw12345678',
                                    first_name='A', last_name='B')


class ExteriorDesignAPITests(APITestCase):
    def setUp(self):
        self.user = make_user(1)
        self.other = make_user(2)
        self.client.force_authenticate(self.user)

    def create(self, **extra):
        payload = {'name': 'Lake house', 'params': {'width': 14, 'roofType': 'hip'}, 'materials': MATERIALS}
        payload.update(extra)
        return self.client.post(URL, payload, format='json')

    # ── create / read ──
    def test_create_fills_defaults_and_normalises(self):
        r = self.create()
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data['params']['width'], 14)
        self.assertEqual(r.data['params']['roofType'], 'hip')
        self.assertEqual(r.data['params']['floors'], 2)              # default
        self.assertEqual(r.data['materials']['roof']['tint'], '#444444')

    def test_create_without_params_gets_a_full_default_house(self):
        r = self.client.post(URL, {'name': 'Bare'}, format='json')
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data['params']['garage'], 'left')
        self.assertEqual(r.data['params']['windowsPerFloor'], 3)
        self.assertEqual(r.data['materials'], {})

    def test_list_is_light_and_only_mine(self):
        self.create(name='Mine')
        ExteriorDesign3D.objects.create(user=self.other, name='Theirs', params={}, materials={})
        r = self.client.get(URL)
        rows = r.data['results'] if isinstance(r.data, dict) else r.data
        self.assertEqual([x['name'] for x in rows], ['Mine'])
        self.assertNotIn('params', rows[0])
        self.assertNotIn('materials', rows[0])

    def test_detail_returns_everything(self):
        pk = self.create().data['id']
        r = self.client.get(f'{URL}{pk}/')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data['materials']['walls']['material'], 'brick_red')
        self.assertEqual(r.data['params']['roofPitch'], 30)

    # ── validation ──
    def test_rejects_out_of_range_params(self):
        for bad in ({'width': 100}, {'floors': 9}, {'roofType': 'dome'}, {'timeOfDay': 3}, {'garage': 'both'}):
            r = self.create(params=bad)
            self.assertEqual(r.status_code, 400, bad)

    def test_rejects_bad_materials(self):
        cases = [
            {'spaceship': {'material': 'brick_red'}},                       # unknown surface
            {'walls': {'material': 'Brick Red!'}},                           # bad id
            {'walls': {'material': 'brick_red', 'tint': 'red'}},             # bad tint
            {'walls': 'brick_red'},                                          # not an object
        ]
        for bad in cases:
            self.assertEqual(self.create(materials=bad).status_code, 400, bad)
        self.assertEqual(self.create(materials=['walls']).status_code, 400)

    def test_thumbnail_rules(self):
        ok = 'data:image/jpeg;base64,/9j/4AAQ'
        self.assertEqual(self.create(thumbnail=ok).status_code, 201)
        self.assertEqual(self.create(thumbnail='http://evil/x.png').status_code, 400)
        self.assertEqual(self.create(thumbnail='data:image/jpeg;base64,' + 'A' * 130_000).status_code, 400)

    def test_blank_name_rejected(self):
        self.assertEqual(self.create(name='   ').status_code, 400)

    def test_project_must_belong_to_user(self):
        foreign = Project.objects.create(client=self.other, title='x', room_type='kitchen', address='a', city='c',
                                         zip_code='1', budget_min=1, budget_max=2)
        self.assertEqual(self.create(project=foreign.pk).status_code, 400)
        mine = Project.objects.create(client=self.user, title='y', room_type='kitchen', address='a', city='c',
                                      zip_code='1', budget_min=1, budget_max=2)
        self.assertEqual(self.create(project=mine.pk).status_code, 201)

    # ── update / delete / isolation ──
    def test_patch_and_put(self):
        pk = self.create().data['id']
        r = self.client.patch(f'{URL}{pk}/', {'name': 'Renamed'}, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data['name'], 'Renamed')
        self.assertEqual(r.data['params']['width'], 14)                  # untouched
        r = self.client.put(f'{URL}{pk}/', {'name': 'Full', 'params': {'floors': 1}, 'materials': {}}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data['params']['floors'], 1)
        self.assertEqual(r.data['materials'], {})

    def test_other_users_cannot_touch_it(self):
        pk = self.create().data['id']
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(f'{URL}{pk}/').status_code, 404)
        self.assertEqual(self.client.patch(f'{URL}{pk}/', {'name': 'x'}, format='json').status_code, 404)
        self.assertEqual(self.client.delete(f'{URL}{pk}/').status_code, 404)

    def test_delete(self):
        pk = self.create().data['id']
        self.assertEqual(self.client.delete(f'{URL}{pk}/').status_code, 204)
        self.assertFalse(ExteriorDesign3D.objects.filter(pk=pk).exists())

    def test_anonymous_gets_401(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(URL).status_code, 401)


# ── 3D interior designer ──────────────────────────────────────────────
import base64
import io
from unittest import mock

from PIL import Image

from .models import InteriorDesign3D
from .photo_service import normalize_analysis, PhotoError

INT_URL = '/api/room3d/interior/'
PHOTO_URL = '/api/room3d/interior/analyze-photo/'


def room(**extra):
    r = {
        'id': 'r1', 'name': 'Living room', 'type': 'living',
        'params': {'width': 6, 'length': 4.5},
        'materials': {'floor': {'material': 'oak_plank', 'tint': ''}, 'walls': {'material': 'paint_matte', 'tint': '#AABBCC'}},
        'furniture': [{'uid': 'f1', 'item': 'sofa_3', 'x': 0, 'z': -1.6, 'rot': 0, 'tint': ''}],
    }
    r.update(extra)
    return r


def jpeg_data_url(size=(64, 48)):
    buf = io.BytesIO()
    Image.new('RGB', size, (200, 190, 170)).save(buf, format='JPEG')
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode('ascii')


class InteriorDesignAPITests(APITestCase):
    def setUp(self):
        self.user = make_user(11)
        self.other = make_user(12)
        self.client.force_authenticate(self.user)

    def create(self, **extra):
        payload = {'name': 'Flat', 'rooms': [room()], 'price_overrides': {'oak_plank': 59.5}}
        payload.update(extra)
        return self.client.post(INT_URL, payload, format='json')

    def test_create_fills_defaults_and_normalises(self):
        r = self.create()
        self.assertEqual(r.status_code, 201, r.data)
        saved = r.data['rooms'][0]
        self.assertEqual(saved['params']['width'], 6)
        self.assertEqual(saved['params']['height'], 2.7)                 # default
        self.assertEqual(saved['params']['doorWall'], 'front')
        self.assertEqual(saved['materials']['walls']['tint'], '#aabbcc')
        self.assertEqual(saved['furniture'][0]['item'], 'sofa_3')
        self.assertEqual(saved['photo'], '')
        self.assertEqual(r.data['price_overrides'], {'oak_plank': 59.5})

    def test_room_without_params_gets_defaults(self):
        r = self.create(rooms=[{'id': 'a', 'name': 'Bath', 'type': 'bathroom'}])
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data['rooms'][0]['params']['windowsBack'], 2)
        self.assertEqual(r.data['rooms'][0]['furniture'], [])

    def test_multiple_rooms_and_photo(self):
        photo = jpeg_data_url()
        r = self.create(rooms=[room(), room(id='r2', name='Kitchen', type='kitchen', photo=photo, furniture=[])])
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual([x['type'] for x in r.data['rooms']], ['living', 'kitchen'])
        self.assertEqual(r.data['rooms'][1]['photo'], photo)

    def test_list_is_light_and_only_mine(self):
        self.create(name='Mine', rooms=[room(), room(id='r2')])
        InteriorDesign3D.objects.create(user=self.other, name='Theirs', rooms=[])
        r = self.client.get(INT_URL)
        rows = r.data['results'] if isinstance(r.data, dict) else r.data
        self.assertEqual([x['name'] for x in rows], ['Mine'])
        self.assertEqual(rows[0]['room_count'], 2)
        self.assertNotIn('rooms', rows[0])

    def test_rejects_bad_rooms(self):
        cases = [
            [],                                                           # no rooms
            [room(type='garage')],                                        # unknown room type
            [room(params={'width': 30})],                                 # out of range
            [room(params={'doorWall': 'ceiling'})],
            [room(materials={'roof': {'material': 'oak_plank'}})],        # exterior surface
            [room(materials={'floor': {'material': 'Oak!'}})],
            [room(furniture=[{'uid': 'a', 'item': 'Sofa 3', 'x': 0, 'z': 0}])],
            [room(furniture=[{'uid': 'a', 'item': 'sofa_3', 'x': 50, 'z': 0}])],
            [room(furniture=[{'uid': 'a', 'item': 'sofa_3', 'x': 0, 'z': 0, 'tint': 'red'}])],
            [room(furniture=[{'uid': 'a', 'item': 'sofa_3', 'x': 0, 'z': 0}, {'uid': 'a', 'item': 'tv_unit', 'x': 1, 'z': 0}])],
            [room(), room()],                                             # duplicate room ids
            [room(photo='http://evil/x.jpg')],
            [room(photo='data:image/jpeg;base64,' + 'A' * 360_000)],
            [room(name='  ')],
            [room(id=f'r{i}') for i in range(17)],                        # too many rooms (max 16)
        ]
        for bad in cases:
            self.assertEqual(self.create(rooms=bad).status_code, 400, bad)
        self.assertEqual(self.client.post(INT_URL, {'name': 'x'}, format='json').status_code, 400)

    def test_rejects_bad_price_overrides(self):
        for bad in ({'oak_plank': -1}, {'oak_plank': 'cheap'}, {'Oak Plank': 10}, {'oak_plank': True}, ['oak_plank']):
            self.assertEqual(self.create(price_overrides=bad).status_code, 400, bad)

    def test_too_many_items_rejected(self):
        many = [{'uid': f'u{i}', 'item': 'dining_chair', 'x': 0, 'z': 0} for i in range(81)]
        self.assertEqual(self.create(rooms=[room(furniture=many)]).status_code, 400)

    def test_patch_put_and_isolation(self):
        pk = self.create().data['id']
        r = self.client.patch(f'{INT_URL}{pk}/', {'name': 'Renamed'}, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data['rooms'][0]['params']['width'], 6)      # untouched
        r = self.client.put(f'{INT_URL}{pk}/', {'name': 'Full', 'rooms': [room(type='bedroom')]}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data['rooms'][0]['type'], 'bedroom')
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(f'{INT_URL}{pk}/').status_code, 404)
        self.assertEqual(self.client.delete(f'{INT_URL}{pk}/').status_code, 404)
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.delete(f'{INT_URL}{pk}/').status_code, 204)

    def test_anonymous_gets_401(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(INT_URL).status_code, 401)
        self.assertEqual(self.client.post(PHOTO_URL, {'image': jpeg_data_url()}, format='json').status_code, 401)


class InteriorPhotoTests(APITestCase):
    def setUp(self):
        self.client.force_authenticate(make_user(21))

    def test_normalize_keeps_only_known_words(self):
        out = normalize_analysis({
            'room_type': 'Kitchen', 'width_m': 40, 'length_m': 'x', 'height_m': 2.5, 'wall_color': '#ABCDEF',
            'floor': 'lava', 'furniture': [{'kind': 'fridge', 'count': 1}, {'kind': 'spaceship'}, {'kind': 'fridge', 'count': 2}, 'junk'],
        })
        self.assertEqual(out['room_type'], 'kitchen')
        self.assertEqual(out['width_m'], 12)
        self.assertEqual(out['length_m'], 4)
        self.assertEqual(out['wall_color'], '#abcdef')
        self.assertEqual(out['floor'], '')
        self.assertEqual(out['furniture'], [{'kind': 'fridge', 'count': 3}])
        self.assertEqual(normalize_analysis({}, 'bathroom')['room_type'], 'bathroom')

    def test_rejects_non_image_payloads(self):
        self.assertEqual(self.client.post(PHOTO_URL, {'image': 'hello'}, format='json').status_code, 400)
        self.assertEqual(self.client.post(PHOTO_URL, {}, format='json').status_code, 400)

    def test_missing_api_key_is_a_clear_503(self):
        with self.settings(ANTHROPIC_API_KEY=''):
            r = self.client.post(PHOTO_URL, {'image': jpeg_data_url()}, format='json')
        self.assertEqual(r.status_code, 503)
        self.assertIn('reference', r.data['error'])

    def test_success_passes_through_the_analysis(self):
        result = ({'room_type': 'bedroom', 'width_m': 4, 'length_m': 3.5, 'height_m': 2.6, 'wall_color': '#eeeeee',
                   'floor': 'carpet', 'furniture': [{'kind': 'bed_double', 'count': 1}], 'style': '', 'summary': ''}, 99)
        with mock.patch('apps.room3d.views.RoomPhotoService') as svc:
            svc.return_value.analyze.return_value = result
            r = self.client.post(PHOTO_URL, {'image': jpeg_data_url(), 'room_type': 'bedroom'}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data['floor'], 'carpet')
        self.assertEqual(r.data['tokens_used'], 99)
        svc.return_value.analyze.assert_called_once()

    def test_service_errors_are_reported(self):
        with mock.patch('apps.room3d.views.RoomPhotoService') as svc:
            svc.return_value.analyze.side_effect = PhotoError('This does not look like a photo of a room.', 422)
            r = self.client.post(PHOTO_URL, {'image': jpeg_data_url()}, format='json')
        self.assertEqual(r.status_code, 422)
        self.assertIn('room', r.data['error'])


# ── floor plan, project board, proposals, AI → 3D ─────────────────────
from .ai_design_service import normalize_interior, normalize_exterior, AIDesignRequestSerializer
from .board_schema import clean_board
from .models import ExteriorDesign3D as Ext

CATALOG = {
    'materials': [
        {'id': 'oak_plank', 'name': 'Oak planks', 'uses': ['floor'], 'unit': 'm2', 'price': 65, 'tintable': False},
        {'id': 'paint_matte', 'name': 'Matt paint', 'uses': ['walls', 'accentWall', 'ceiling'], 'unit': 'm2', 'price': 12, 'tintable': True},
        {'id': 'brick_red', 'name': 'Red brick', 'uses': ['walls', 'chimney'], 'unit': 'm2', 'price': 95, 'tintable': False},
    ],
    'furniture': [
        {'id': 'sofa_3', 'name': 'Sofa', 'category': 'seating', 'price': 1450, 'rooms': ['living']},
        {'id': 'dining_chair', 'name': 'Chair', 'category': 'seating', 'price': 160, 'rooms': ['dining']},
    ],
}

BOARD = {
    'selections': {'mat:r1:floor': {'status': 'approved', 'include': True, 'note': 'Client loves it'},
                   'fur:r1:sofa_3': {'status': 'proposed', 'include': False}},
    'custom_items': [{'id': 'c1', 'room': 'r1', 'name': 'Bespoke shelving', 'category': 'Joinery', 'vendor': 'Local joiner',
                      'url': 'https://example.com/shelf', 'qty': 2, 'unit': 'pc', 'unit_price': 850}],
    'moodboard': {'images': [], 'notes': 'Warm and calm', 'palette': ['#EFE6D8', '#5f7f6b']},
    'estimate': {'markup_pct': 15, 'contingency_pct': 10, 'tax_pct': 8, 'discount': 500,
                 'labour': [{'id': 'l1', 'name': 'Decorator', 'qty': 24, 'unit': 'hr', 'rate': 45}],
                 'client': {'name': 'Ana Client', 'email': 'ana@example.com'}, 'terms': '50% deposit'},
}


class FloorPlanAndBoardTests(APITestCase):
    def setUp(self):
        self.user = make_user(31)
        self.client.force_authenticate(self.user)

    def create(self, **extra):
        payload = {'name': 'Home', 'rooms': [room(plan={'x': 0, 'z': 0}), room(id='r2', name='Dining', type='dining', furniture=[], plan={'x': 6.3, 'z': 0})],
                   'connections': [{'id': 'c1', 'a': 'r1', 'b': 'r2', 'offset': 0.2}], 'board': BOARD}
        payload.update(extra)
        return self.client.post(INT_URL, payload, format='json')

    def test_plan_connections_and_board_round_trip(self):
        r = self.create()
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data['rooms'][1]['plan'], {'x': 6.3, 'z': 0})
        self.assertEqual(r.data['connections'][0]['kind'], 'door')
        self.assertEqual(r.data['board']['moodboard']['palette'], ['#efe6d8', '#5f7f6b'])
        self.assertEqual(r.data['board']['estimate']['valid_days'], 30)
        self.assertEqual(r.data['board']['estimate']['budget'], 0)
        self.assertFalse(r.data['board']['selections']['fur:r1:sofa_3']['include'])
        self.assertIsNone(r.data['share_token'])
        # a room without a plan position starts at the origin; utility rooms and "no outside door" are allowed
        r = self.create(rooms=[room(type='utility', params={'doorWall': 'none'})], connections=[])
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data['rooms'][0]['plan'], {'x': 0.0, 'z': 0.0})

    def test_bad_connections_rejected(self):
        for bad in ([{'id': 'c1', 'a': 'r1', 'b': 'r1'}],
                    [{'id': 'c1', 'a': 'r1', 'b': 'zz'}],
                    [{'id': 'c1', 'a': 'r1', 'b': 'r2'}, {'id': 'c2', 'a': 'r2', 'b': 'r1'}],
                    [{'id': 'c1', 'a': 'r1', 'b': 'r2', 'offset': 3}]):
            self.assertEqual(self.create(connections=bad).status_code, 400, bad)

    def test_replacing_rooms_drops_connections_to_removed_rooms(self):
        pk = self.create().data['id']
        r = self.client.patch(f'{INT_URL}{pk}/', {'rooms': [room()]}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data['connections'], [])

    def test_board_validation(self):
        bad_boards = [
            {'selections': {'bad key!': {}}},
            {'selections': {'k': {'status': 'maybe'}}},
            {'custom_items': [{'id': 'c1', 'name': ''}]},
            {'custom_items': [{'id': 'c1', 'name': 'x', 'url': 'javascript:alert(1)'}]},
            {'custom_items': [{'id': 'c1', 'name': 'x'}, {'id': 'c1', 'name': 'y'}]},
            {'moodboard': {'images': ['http://x/y.png']}},
            {'moodboard': {'palette': ['red']}},
            {'estimate': {'markup_pct': 900}},
            {'estimate': {'tax_pct': 'lots'}},
            {'estimate': {'budget': -1}},
            {'estimate': {'labour': [{'id': 'l1', 'name': 'x', 'unit': 'week'}]}},
            {'prices': {'Oak!': 3}},
            {'prices': {'oak_plank': -3}},
        ]
        for bad in bad_boards:
            self.assertEqual(self.create(board=bad).status_code, 400, bad)
        self.assertEqual(clean_board({})['estimate']['markup_pct'], 0)

    def test_exterior_has_a_board_too(self):
        r = self.client.post(URL, {'name': 'Front', 'materials': MATERIALS, 'board': BOARD, 'brief': {'source': 'ai', 'style': 'Farmhouse', 'palette': ['#FFFFFF', 'nope']}}, format='json')
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data['board']['custom_items'][0]['unit_price'], 850)
        r = self.client.patch(f"{URL}{r.data['id']}/", {'board': {**BOARD, 'prices': {'brick_red': 88}}}, format='json')
        self.assertEqual(r.data['board']['prices'], {'brick_red': 88.0})
        self.assertEqual(r.data['brief'], {'source': 'ai', 'style': 'Farmhouse', 'palette': ['#ffffff']})


class ProposalTests(APITestCase):
    def setUp(self):
        self.user = make_user(41)
        self.other = make_user(42)
        self.client.force_authenticate(self.user)
        self.pk = self.client.post(INT_URL, {'name': 'Proposal home', 'rooms': [room()], 'board': BOARD}, format='json').data['id']

    def share(self, **body):
        return self.client.post(f'{INT_URL}{self.pk}/share/', body, format='json')

    def test_share_view_respond_and_revoke(self):
        token = self.share().data['share_token']
        self.assertTrue(len(token) > 20)
        self.assertEqual(self.share().data['share_token'], token)                 # stable unless rotated
        self.client.force_authenticate(None)
        r = self.client.get(f'/api/room3d/proposal/{token}/')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data['kind'], 'interior')
        self.assertEqual(r.data['rooms'][0]['id'], 'r1')
        self.assertEqual(r.data['board']['estimate']['client']['name'], 'Ana Client')
        self.assertNotIn('share_token', r.data)

        self.assertEqual(self.client.post(f'/api/room3d/proposal/{token}/respond/', {'decision': 'approve', 'name': ''}, format='json').status_code, 400)
        self.assertEqual(self.client.post(f'/api/room3d/proposal/{token}/respond/', {'decision': 'maybe', 'name': 'Ana'}, format='json').status_code, 400)
        r = self.client.post(f'/api/room3d/proposal/{token}/respond/', {'decision': 'approve', 'name': 'Ana Client', 'comment': 'Go ahead', 'total': 12345.678}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data['approval']['status'], 'approved')
        self.assertEqual(r.data['approval']['total'], 12345.68)

        self.client.force_authenticate(self.user)
        r = self.client.get(f'{INT_URL}{self.pk}/')
        self.assertEqual(r.data['approval']['name'], 'Ana Client')
        rows = self.client.get(INT_URL).data
        rows = rows['results'] if isinstance(rows, dict) else rows
        self.assertEqual(rows[0]['approval_status'], 'approved')
        # the designer cannot fake an approval through a normal save
        r = self.client.patch(f'{INT_URL}{self.pk}/', {'approval': {'status': 'approved', 'name': 'Me'}, 'share_token': 'x'}, format='json')
        self.assertEqual(r.data['approval']['name'], 'Ana Client')
        self.assertEqual(r.data['share_token'], token)

        new = self.share(rotate=True, reset_approval=True).data
        self.assertNotEqual(new['share_token'], token)
        self.assertEqual(new['approval'], {})
        self.assertEqual(self.client.get(f'/api/room3d/proposal/{token}/').status_code, 404)
        self.assertEqual(self.client.delete(f'{INT_URL}{self.pk}/share/').status_code, 204)
        self.assertEqual(self.client.get(f"/api/room3d/proposal/{new['share_token']}/").status_code, 404)

    def test_only_the_owner_can_share(self):
        self.client.force_authenticate(self.other)
        self.assertEqual(self.share().status_code, 404)
        self.client.force_authenticate(None)
        self.assertEqual(self.share().status_code, 401)

    def test_exterior_proposal(self):
        pk = self.client.post(URL, {'name': 'Facade', 'materials': MATERIALS}, format='json').data['id']
        token = self.client.post(f'{URL}{pk}/share/', {}, format='json').data['share_token']
        self.client.force_authenticate(None)
        r = self.client.get(f'/api/room3d/proposal/{token}/')
        self.assertEqual(r.data['kind'], 'exterior')
        self.assertEqual(r.data['materials']['walls']['material'], 'brick_red')
        self.assertEqual(r.data['params']['roofType'], 'gable')
        self.assertTrue(Ext.objects.filter(share_token=token).exists())


class AIDesign3DTests(APITestCase):
    def setUp(self):
        self.client.force_authenticate(make_user(51))

    def req(self, **extra):
        s = AIDesignRequestSerializer(data={'kind': 'interior', 'idea': 'Calm family flat', **CATALOG, **extra})
        s.is_valid(raise_exception=True)
        return s.validated_data

    def test_interior_answer_is_held_to_the_catalogue(self):
        out = normalize_interior({
            'name': 'Calm flat', 'palette': ['#AABBCC', 'red'],
            'rooms': [
                {'name': 'Living', 'type': 'living', 'width': 40, 'length': 4, 'height': 2.6,
                 'materials': {'floor': {'material': 'oak_plank'}, 'walls': {'material': 'paint_matte', 'tint': '#EFE6D8'},
                               'ceiling': {'material': 'oak_plank'}, 'roof': {'material': 'paint_matte'}, 'accentWall': {'material': 'made_up'}},
                 'furniture': [{'item': 'sofa_3', 'count': 99}, {'item': 'spaceship'}]},
                {'name': 'Garage', 'type': 'garage'},
            ],
        }, self.req())
        self.assertEqual(len(out['rooms']), 1)
        r = out['rooms'][0]
        self.assertEqual(r['width'], 12)
        self.assertEqual(r['materials'], {'floor': {'material': 'oak_plank', 'tint': ''}, 'walls': {'material': 'paint_matte', 'tint': '#efe6d8'}})
        self.assertEqual(r['furniture'], [{'item': 'sofa_3', 'count': 12}])
        self.assertEqual(out['palette'], ['#aabbcc'])
        with self.assertRaises(Exception):
            normalize_interior({'rooms': []}, self.req())

    def test_exterior_answer_keeps_only_valid_params(self):
        out = normalize_exterior({'params': {'width': 14, 'floors': 9, 'roofType': 'hip', 'garage': 'both', 'timeOfDay': 3},
                                  'materials': {'walls': {'material': 'brick_red'}, 'roof': {'material': 'brick_red'}}}, self.req(kind='exterior'))
        self.assertEqual(out['params']['width'], 14)
        self.assertEqual(out['params']['floors'], 2)            # out of range -> default
        self.assertEqual(out['params']['roofType'], 'hip')
        self.assertEqual(out['params']['garage'], 'left')
        self.assertEqual(out['materials'], {'walls': {'material': 'brick_red', 'tint': ''}})

    def test_endpoint(self):
        with self.settings(ANTHROPIC_API_KEY=''):
            r = self.client.post('/api/room3d/ai-design/', {'kind': 'interior', 'idea': 'x', **CATALOG}, format='json')
        self.assertEqual(r.status_code, 503)
        self.assertEqual(self.client.post('/api/room3d/ai-design/', {'kind': 'garden', 'idea': 'x', **CATALOG}, format='json').status_code, 400)
        self.assertEqual(self.client.post('/api/room3d/ai-design/', {'kind': 'interior', 'idea': 'x', 'materials': []}, format='json').status_code, 400)
        answer = ({'name': 'A', 'style': '', 'summary': '', 'palette': [], 'rooms': [{'name': 'L', 'type': 'living', 'width': 5, 'length': 4, 'height': 2.7, 'materials': {}, 'furniture': []}]}, 321)
        with mock.patch('apps.room3d.views.AIDesignService') as svc:
            svc.return_value.design.return_value = answer
            r = self.client.post('/api/room3d/ai-design/', {'kind': 'interior', 'idea': 'Cosy flat', 'rooms': ['living'], **CATALOG}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data['tokens_used'], 321)
        sent = svc.return_value.design.call_args[0][0]
        self.assertEqual(sent['rooms'], ['living'])
        self.assertEqual(sent['materials'][0]['id'], 'oak_plank')


# ── exterior benchmark: house photo, orientation ──────────────────────
from .photo_service import normalize_exterior_analysis


class ExteriorPhotoTests(APITestCase):
    def setUp(self):
        self.client.force_authenticate(make_user(61))

    def test_photo_and_facing_are_saved_and_validated(self):
        photo = jpeg_data_url()
        r = self.client.post(URL, {'name': 'Mine', 'photo': photo, 'params': {'facing': 'E'}}, format='json')
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data['photo'], photo)
        self.assertEqual(r.data['params']['facing'], 'E')
        self.assertEqual(self.client.post(URL, {'name': 'x', 'params': {'facing': 'NE'}}, format='json').status_code, 400)
        self.assertEqual(self.client.post(URL, {'name': 'x', 'photo': 'http://evil/x.jpg'}, format='json').status_code, 400)
        self.assertEqual(self.client.post(URL, {'name': 'x'}, format='json').data['params']['facing'], 'S')

    def test_normalize_keeps_only_known_words(self):
        out = normalize_exterior_analysis({'floors': 7, 'roof_type': 'dome', 'roof_pitch': 80, 'garage': 'both', 'chimney': True,
                                           'wall': 'Brick', 'wall_color': '#AA0000', 'roof': 'thatch', 'trim_color': 'white'})
        self.assertEqual(out['floors'], 3)
        self.assertEqual(out['roof_type'], 'gable')
        self.assertEqual(out['roof_pitch'], 45)
        self.assertEqual(out['garage'], 'none')
        self.assertEqual(out['wall'], 'brick')
        self.assertEqual(out['wall_color'], '#aa0000')
        self.assertEqual(out['roof'], '')
        self.assertEqual(out['trim_color'], '')
        self.assertFalse(normalize_exterior_analysis({'roof_type': 'flat', 'chimney': True})['chimney'])

    def test_endpoint(self):
        url = '/api/room3d/exterior/analyze-photo/'
        self.assertEqual(self.client.post(url, {'image': 'nope'}, format='json').status_code, 400)
        with self.settings(ANTHROPIC_API_KEY=''):
            r = self.client.post(url, {'image': jpeg_data_url()}, format='json')
        self.assertEqual(r.status_code, 503)
        self.assertIn('reference', r.data['error'])
        with mock.patch('apps.room3d.views.HousePhotoService') as svc:
            svc.return_value.analyze.return_value = ({'floors': 2, 'roof_type': 'hip'}, 12)
            r = self.client.post(url, {'image': jpeg_data_url()}, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data['roof_type'], 'hip')
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post(url, {'image': jpeg_data_url()}, format='json').status_code, 401)


class RoomRedesignAPITests(APITestCase):
    url = '/api/room3d/interior/redesign/'

    def test_redesign_generation_and_history(self):
        from django.core.cache import cache
        from apps.ai_design.models import AIDesignRequest
        from .redesign_service import normalize_variation

        cache.clear()
        user = make_user(41)
        payload = {'room_type': 'bedroom', 'styles': ['Modern', 'Modern'], 'image': ''}
        self.assertEqual(self.client.post(self.url, payload, format='json').status_code, 401)
        self.client.force_authenticate(user)
        self.assertEqual(self.client.post(self.url, {**payload, 'styles': []}, format='json').status_code, 400)
        AIDesignRequest.objects.create(user=user, room_type='bedroom', user_idea='Earlier idea')
        variation = normalize_variation({'title': 'Modern bedroom', 'svg': '<svg/>'}, 'Modern')
        with mock.patch('apps.room3d.views.RoomRedesignService') as service:
            service.return_value.redesign.return_value = ([variation], 52)
            response = self.client.post(self.url, payload, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        service.return_value.redesign.assert_called_once_with('bedroom', ['Modern'], '', '')
        saved_id = response.data['id']

        history = self.client.get('/api/ai/history/', {'design_type': 'interior', 'redesign': 1})
        self.assertEqual(history.status_code, 200, history.data)
        records = history.data['results'] if isinstance(history.data, dict) else history.data
        self.assertEqual([record['id'] for record in records], [saved_id])
        self.assertEqual(AIDesignRequest.objects.get(pk=saved_id).generated_images, [variation])
