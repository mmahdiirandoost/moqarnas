"""Shared OpenAI Responses API client for design and vision features."""

import base64
import json

from django.conf import settings
from openai import APIError, APITimeoutError, AuthenticationError, OpenAI, PermissionDeniedError, RateLimitError


class AIError(Exception):
    def __init__(self, message, status_code=400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def client_and_model(missing_message='AI is not configured on the server. Set OPENAI_API_KEY and restart the backend.'):
    key = settings.OPENAI_API_KEY.strip()
    if not key:
        raise AIError(missing_message, 503)
    return OpenAI(api_key=key, timeout=75.0, max_retries=1), settings.OPENAI_MODEL


def image_input(image_bytes, media_type):
    encoded = base64.b64encode(image_bytes).decode('ascii')
    return {'type': 'input_image', 'image_url': f'data:{media_type};base64,{encoded}', 'detail': 'high'}


def _call(client, model, instructions, content, max_tokens, *, json_output=False):
    options = {'text': {'format': {'type': 'json_object'}}} if json_output else {}
    try:
        response = client.responses.create(
            model=model, instructions=instructions, max_output_tokens=max_tokens,
            input=content if isinstance(content, str) else [{'role': 'user', 'content': content}],
            store=False, **options,
        )
    except (AuthenticationError, PermissionDeniedError) as exc:
        raise AIError('OpenAI rejected the API credentials or model access. Check the server configuration.', 503) from exc
    except RateLimitError as exc:
        raise AIError('OpenAI rate limit or quota reached. Please try again later.', 429) from exc
    except APITimeoutError as exc:
        raise AIError('The AI took too long to respond. Please try again.', 504) from exc
    except APIError as exc:
        raise AIError('OpenAI could not complete the request. Please try again.', 502) from exc

    if response.status == 'incomplete':
        raise AIError('The AI did not finish its answer. Please try again.', 502)
    text = (response.output_text or '').strip()
    if response.status != 'completed' or not text:
        raise AIError('The AI returned no usable answer. Please try again.', 502)
    tokens = response.usage.total_tokens if response.usage else 0
    return text, tokens


def call_text(client, model, instructions, content, max_tokens):
    return _call(client, model, instructions, content, max_tokens)


def call_json(client, model, instructions, content, max_tokens):
    text, tokens = _call(client, model, instructions, content, max_tokens, json_output=True)
    try:
        data = json.loads(text)
    except ValueError as exc:
        raise AIError('The AI returned an unreadable answer. Please try again.', 502) from exc
    if not isinstance(data, dict):
        raise AIError('The AI returned an unreadable answer. Please try again.', 502)
    return data, tokens
