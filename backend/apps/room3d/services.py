import anthropic
import json
from django.conf import settings


class Room3DPromptService:
    """
    Uses Claude to:
    1. Build a detailed, photorealistic image-generation prompt from the room layout + selected items
    2. Generate a room description for the client
    3. Suggest missing items or compatibility issues
    """

    def __init__(self):
        self.client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
        self.model = "claude-opus-4-6"

    def generate_room_prompt(self, design_data: dict) -> dict:
        """
        design_data keys:
          room_type, room_shape, room_width_m, room_length_m, room_height_m,
          wall_color, floor_color, floor_material,
          style_description, lighting_mood,
          placed_items: [{name, category, color, material, width_cm, depth_cm, height_cm, pos_x, pos_z, rotation_y}]
        """
        prompt = self._build_prompt(design_data)

        try:
            message = self.client.messages.create(
                model=self.model,
                max_tokens=2048,
                system=self._system_prompt(),
                messages=[{"role": "user", "content": prompt}],
            )
            raw = message.content[0].text
            tokens = message.usage.input_tokens + message.usage.output_tokens
            parsed = self._parse(raw)
            parsed["tokens_used"] = tokens
            return parsed

        except anthropic.APIError as e:
            return {
                "error": str(e),
                "image_prompt": self._fallback_prompt(design_data),
                "description": "",
                "suggestions": [],
                "missing_items": [],
                "tokens_used": 0,
            }

    # ── private ────────────────────────────────────────────────────────

    def _system_prompt(self) -> str:
        return """You are an expert interior designer and 3D visualisation specialist.
Your job is to convert a room layout description (room dimensions + list of placed furniture items) 
into a precise, photorealistic image generation prompt that will produce a beautiful 3D room render.

Always return valid JSON only — no preamble, no markdown fences."""

    def _build_prompt(self, d: dict) -> str:
        items = d.get("placed_items", [])
        items_desc = "\n".join(
            f"  - {it['name']} ({it['category']}): {it.get('color','')}, {it.get('material','')}, "
            f"size {it.get('width_cm','?')}W × {it.get('depth_cm','?')}D × {it.get('height_cm','?')}H cm, "
            f"positioned at ({it.get('pos_x', 0):.1f}m, {it.get('pos_z', 0):.1f}m from corner)"
            for it in items
        )

        return f"""
Room layout to visualise:

ROOM SPECS:
- Type: {d.get('room_type', 'living room')}
- Shape: {d.get('room_shape', 'rectangular')}
- Dimensions: {d.get('room_width_m', 4)}m wide × {d.get('room_length_m', 5)}m long × {d.get('room_height_m', 2.7)}m high
- Wall finish: color {d.get('wall_color', '#F5F0EB')} 
- Floor: {d.get('floor_material', 'hardwood')}, color {d.get('floor_color', '#C4A882')}
- Style: {d.get('style_description', 'modern minimalist')}
- Lighting mood: {d.get('lighting_mood', 'natural daylight, warm afternoon')}

PLACED ITEMS ({len(items)} total):
{items_desc if items_desc else '  (no items placed yet)'}

Return a JSON object with EXACTLY this structure:
{{
  "image_prompt": "A highly detailed, photorealistic architectural interior render of [describe the full room in one long paragraph — camera angle: eye-level perspective from the doorway, 35mm lens. Describe exactly what is visible: the wall finish, floor material, each item of furniture in its correct position, the lighting, shadows, atmosphere, time of day. Use precise material language: 'brushed brass pendant lamp', 'boucle upholstered sofa', 'white oak parquet floor'. End with rendering style: 'architectural CGI, professional interior photography, 8K, ray-traced lighting, photorealistic materials]",
  "description": "2-3 sentence natural description of the finished room as a designer would describe it to a client",
  "camera_angle": "e.g. 'Eye-level from north-west corner, wide angle'",
  "dominant_style": "e.g. 'Japandi Minimalist'",
  "color_palette_summary": "Brief description of the color story",
  "suggestions": [
    "Specific actionable suggestion to improve the design",
    "Another suggestion"
  ],
  "missing_items": [
    {{"category": "lighting", "reason": "No overhead lighting placed — room will feel dark in renders"}},
    {{"category": "rug", "reason": "Bare floor under seating area — a rug would anchor the sofa grouping"}}
  ],
  "estimated_cost_range": "$X,000 – $Y,000",
  "compatibility_score": 85
}}
"""

    def _fallback_prompt(self, d: dict) -> str:
        items = d.get("placed_items", [])
        item_names = ", ".join(i["name"] for i in items[:6]) if items else "furniture"
        return (
            f"Photorealistic interior render of a {d.get('room_type', 'room')}, "
            f"{d.get('room_width_m', 4)}m × {d.get('room_length_m', 5)}m, "
            f"{d.get('style_description', 'modern')} style, featuring {item_names}. "
            f"Eye-level perspective, architectural CGI, 8K, ray-traced lighting."
        )

    def _parse(self, raw: str) -> dict:
        text = raw.strip()
        if "```json" in text:
            text = text.split("```json")[1].split("```")[0].strip()
        elif "```" in text:
            text = text.split("```")[1].split("```")[0].strip()
        try:
            data = json.loads(text)
            return {
                "image_prompt": data.get("image_prompt", ""),
                "description": data.get("description", ""),
                "camera_angle": data.get("camera_angle", ""),
                "dominant_style": data.get("dominant_style", ""),
                "color_palette_summary": data.get("color_palette_summary", ""),
                "suggestions": data.get("suggestions", []),
                "missing_items": data.get("missing_items", []),
                "estimated_cost_range": data.get("estimated_cost_range", ""),
                "compatibility_score": data.get("compatibility_score", 70),
                "error": None,
            }
        except json.JSONDecodeError as e:
            return {
                "image_prompt": self._fallback_prompt({}),
                "description": raw[:500],
                "suggestions": [],
                "missing_items": [],
                "compatibility_score": 50,
                "error": f"Parse error: {e}",
            }
