from types import SimpleNamespace
from unittest.mock import Mock, patch

from django.test import SimpleTestCase, override_settings
from openai import APITimeoutError

from .floor_plan_service import FloorPlanService
from .openai_service import AIError, call_json, client_and_model
from .services import AIDesignService


@override_settings(OPENAI_API_KEY='test-key', OPENAI_MODEL='test-model')
class ResponsesTests(SimpleTestCase):
    def setUp(self):
        client_patch = patch('apps.ai_design.openai_service.OpenAI')
        self.client_factory = client_patch.start()
        self.addCleanup(client_patch.stop)
        self.create_response = self.client_factory.return_value.responses.create

    def reply(self, text, status='completed'):
        self.create_response.return_value = SimpleNamespace(
            status=status, output_text=text, usage=SimpleNamespace(total_tokens=49),
        )

    def test_design_generation_uses_json_and_retains_token_count(self):
        self.reply('{"design_concept":"Natural oak kitchen"}')
        design = AIDesignService().generate_design({'room_type': 'kitchen'})
        self.assertEqual(design['design_concept'], 'Natural oak kitchen')
        self.assertEqual(design['tokens_used'], 49)
        request = self.create_response.call_args.kwargs
        self.assertEqual(request['model'], 'test-model')
        self.assertFalse(request['store'])
        self.assertEqual(request['text']['format']['type'], 'json_object')

    def test_floor_plan_sends_prepared_image_as_responses_input(self):
        self.reply('{"overall":{"width_m":4,"length_m":5},"rooms":[{"id":"living","w":4,"h":5}]}')
        result, tokens = FloorPlanService().analyze(b'mock-image', 'image/png')
        self.assertEqual(len(result['rooms']), 1)
        self.assertEqual(tokens, 49)
        image, prompt = self.create_response.call_args.kwargs['input'][0]['content']
        self.assertEqual(image['image_url'], 'data:image/png;base64,bW9jay1pbWFnZQ==')
        self.assertEqual(image['type'], 'input_image')
        self.assertEqual(prompt['type'], 'input_text')

    def test_incomplete_and_malformed_responses_are_errors(self):
        client, model = client_and_model()
        for text, status in [('{"result":true}', 'incomplete'), ('[]', 'completed'), ('not JSON', 'completed')]:
            with self.subTest(status=status, text=text):
                self.reply(text, status)
                with self.assertRaises(AIError) as error:
                    call_json(client, model, 'Return JSON', 'prompt', 300)
                self.assertEqual(error.exception.status_code, 502)

    def test_timeout_is_mapped(self):
        client, model = client_and_model()
        self.create_response.side_effect = APITimeoutError(request=Mock(headers={}))
        with self.assertRaises(AIError) as error:
            call_json(client, model, 'Return JSON', 'prompt', 300)
        self.assertEqual(error.exception.status_code, 504)

    @override_settings(OPENAI_API_KEY='')
    def test_missing_key_skips_client_construction(self):
        with self.assertRaises(AIError) as error:
            client_and_model()
        self.assertEqual(error.exception.status_code, 503)
        self.client_factory.assert_not_called()
