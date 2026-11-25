"""One place that talks to Claude for the 3D designers and turns every failure into a clear user message."""
import json

import anthropic
from django.conf import settings

from apps.ai_design.floor_plan_service import FloorPlanError, _extract_json

AIError = FloorPlanError


def client_and_model(missing_message):
    key = getattr(settings, 'ANTHROPIC_API_KEY', '')
    if not key:
        raise AIError(missing_message, status_code=503)
    return (
        anthropic.Anthropic(api_key=key, timeout=150.0, max_retries=1),
        getattr(settings, 'ANTHROPIC_MODEL', 'claude-sonnet-5-5'),
    )


def call_json(client, model, system, content, max_tokens):
    """send one user turn, return (parsed JSON object, tokens used)"""
    try:
        msg = client.messages.create(
            model=model, max_tokens=max_tokens, system=system,
            messages=[{'role': 'user', 'content': content}],
        )
    except anthropic.AuthenticationError:
        raise AIError('The Anthropic API key was rejected. Check ANTHROPIC_API_KEY.', 503)
    except anthropic.RateLimitError:
        raise AIError('The AI service is rate-limited right now. Please retry in a minute.', 429)
    except anthropic.APITimeoutError:
        raise AIError('The AI took too long to respond. Please try again.', 504)
    except anthropic.APIError as e:
        raise AIError(f'AI service error: {getattr(e, "message", str(e))}', 502)

    text = ''.join(b.text for b in msg.content if getattr(b, 'type', '') == 'text')
    try:
        data = _extract_json(text)
    except (ValueError, json.JSONDecodeError):
        raise AIError('The AI returned an unreadable answer. Please try again.', 502)
    tokens = (msg.usage.input_tokens or 0) + (msg.usage.output_tokens or 0)
    return data, tokens
