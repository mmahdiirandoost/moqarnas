import anthropic
import json
from django.conf import settings


class AIDesignService:
    """
    Claude-powered design generator for 3 design types:
      1. Interior Design  — rooms, materials, color schemes
      2. Exterior Design  — facades, landscaping, outdoor spaces
      3. Floor Plan Design — space planning, layout, traffic flow
    """

    def __init__(self):
        self.client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
        self.model  = "claude-opus-4-6"

    # ── Public entry points ──────────────────────────────────────────

    def generate_design(self, data: dict) -> dict:
        """Route to correct generator based on design_type."""
        dtype = data.get('design_type', 'interior')
        if dtype == 'exterior':
            return self._generate_exterior(data)
        elif dtype == 'floor':
            return self._generate_floor(data)
        else:
            return self._generate_interior(data)

    def generate_image_description(self, design_concept, room_type, style, design_type='interior'):
        prompt = (
            f"Write a detailed photorealistic image generation prompt for a {design_type} design "
            f"of a {room_type} in {style or 'contemporary'} style.\n"
            f"Concept summary: {design_concept[:500]}\n"
            "Return ONLY the image prompt (2-3 sentences), no preamble."
        )
        try:
            msg = self.client.messages.create(model=self.model, max_tokens=300,
                messages=[{"role":"user","content":prompt}])
            return msg.content[0].text.strip()
        except Exception:
            return f"Photorealistic {style} {design_type} design of {room_type}, professional photography, 8K"

    def analyze_compatibility(self, design_data, project_data):
        prompt = f"""
Analyze design compatibility with project constraints.

DESIGN:
{json.dumps(design_data, indent=2)}

PROJECT:
- Room type: {project_data.get('room_type')}
- Budget: ${project_data.get('budget_min',0)} – ${project_data.get('budget_max',0)}
- Style: {project_data.get('style_preference')}
- Must haves: {project_data.get('must_haves','None')}
- Deal breakers: {project_data.get('deal_breakers','None')}

Return JSON:
{{"score":80,"is_buildable":true,"budget_compatible":true,"style_compatible":true,
"issues":[{{"type":"budget","severity":"medium","message":"..."}}],
"recommendations":["..."],"summary":"..."}}
"""
        try:
            msg = self.client.messages.create(model=self.model, max_tokens=1024,
                messages=[{"role":"user","content":prompt}])
            text = self._clean_json(msg.content[0].text)
            return json.loads(text)
        except Exception as e:
            return {"score":50,"is_buildable":True,"issues":[],"recommendations":[],"summary":"Analysis unavailable.","error":str(e)}

    # ── Interior ─────────────────────────────────────────────────────

    def _generate_interior(self, data):
        prompt = f"""
You are an expert interior designer. A client wants to redesign their {data.get('room_type','room')}.

CLIENT IDEA: "{data.get('user_idea','')}"
Style: {data.get('style','Not specified')}
Colors: {data.get('color_palette','Not specified')}
Budget: {data.get('budget_range','Not specified')}
Dimensions: {data.get('room_dimensions','Not specified')}
Special requirements: {data.get('special_requirements','None')}

Generate a full interior design package. Return ONLY this JSON:
{{
  "design_concept": "Detailed 3-4 paragraph interior design vision",
  "style_name": "Specific style name",
  "color_scheme": {{"primary":"#hex","secondary":"#hex","accent":"#hex","neutral":"#hex","description":"color story"}},
  "materials_suggestions": [
    {{"category":"Flooring|Walls|Lighting|Furniture|Textiles","item":"name","description":"why it works","estimated_cost_per_unit":100,"unit":"sq ft","quantity_estimate":50,"total_estimate":5000,"where_to_buy":"retailer","alternatives":["budget","luxury"]}}
  ],
  "estimated_cost_breakdown": {{
    "labor":{{"demolition":1000,"installation":5000,"painting":1500,"total":7500}},
    "materials":{{"total":12000}},
    "contingency_10_percent":1950,
    "grand_total_min":18000,"grand_total_max":24000
  }},
  "shopping_list": [{{"item":"name","category":"cat","quantity":1,"unit":"piece","estimated_price":299,"priority":"essential|recommended|optional","notes":"..."}}],
  "design_phases": [{{"phase":1,"name":"Demolition","duration_days":3,"description":"...","tasks":["task1"]}}],
  "contractor_brief": "3-4 paragraph brief for the contractor",
  "compatibility_notes": "Any constraints or issues",
  "key_features": ["Feature 1","Feature 2","Feature 3","Feature 4","Feature 5"],
  "image_prompt": "Photorealistic interior render prompt, 2-3 sentences"
}}"""
        return self._call_claude(prompt)

    # ── Exterior ─────────────────────────────────────────────────────

    def _generate_exterior(self, data):
        prompt = f"""
You are an expert landscape architect and exterior design specialist.
A client wants to redesign their: {data.get('room_type','house facade').replace('_',' ')}

CLIENT IDEA: "{data.get('user_idea','')}"
Style: {data.get('style','Not specified')}
Colors/Finishes: {data.get('color_palette','Not specified')}
Budget: {data.get('budget_range','Not specified')}
Area dimensions: {data.get('room_dimensions','Not specified')}
Special requirements: {data.get('special_requirements','None')}

Generate a complete exterior design package. Return ONLY this JSON:
{{
  "design_concept": "Detailed 3-4 paragraph exterior design vision covering facade treatment, landscaping approach, materials palette, lighting strategy and curb appeal goals",
  "style_name": "Specific exterior style (e.g. 'Modern Farmhouse', 'Mediterranean Revival')",
  "color_scheme": {{"primary":"#hex","secondary":"#hex","accent":"#hex","neutral":"#hex","description":"how the palette works on the exterior"}},
  "materials_suggestions": [
    {{"category":"Cladding|Roofing|Paving|Planting|Lighting|Fencing|Water Features","item":"specific material/product","description":"why this works","estimated_cost_per_unit":50,"unit":"sq ft|piece|linear ft","quantity_estimate":200,"total_estimate":10000,"where_to_buy":"retailer","alternatives":["budget option","premium option"]}}
  ],
  "estimated_cost_breakdown": {{
    "labor":{{"demolition":2000,"hardscaping":8000,"planting":3000,"painting_cladding":4000,"total":17000}},
    "materials":{{"total":15000}},
    "contingency_10_percent":3200,
    "grand_total_min":28000,"grand_total_max":38000
  }},
  "shopping_list": [{{"item":"name","category":"Plants|Paving|Lighting|Hardware","quantity":1,"unit":"piece","estimated_price":150,"priority":"essential|recommended|optional","notes":"planting season notes etc"}}],
  "design_phases": [{{"phase":1,"name":"Site Prep & Demolition","duration_days":5,"description":"...","tasks":["Remove existing","Grade soil"]}}],
  "contractor_brief": "3-4 paragraph brief covering scope, materials specification, phasing and any structural/drainage considerations",
  "compatibility_notes": "Site-specific constraints: drainage, sun exposure, HOA rules, soil type",
  "key_features": ["Feature 1","Feature 2","Feature 3","Feature 4","Feature 5"],
  "image_prompt": "Photorealistic exterior architectural visualization prompt, 2-3 sentences, specify time of day and season"
}}"""
        return self._call_claude(prompt)

    # ── Floor Plan ───────────────────────────────────────────────────

    def _generate_floor(self, data):
        prompt = f"""
You are an expert space planner and architectural designer.
A client needs a floor plan design for: {data.get('room_type','open plan').replace('_',' ')}

CLIENT IDEA: "{data.get('user_idea','')}"
Style: {data.get('style','Not specified')}
Dimensions: {data.get('room_dimensions','Not specified')}
Budget: {data.get('budget_range','Not specified')}
Special requirements: {data.get('special_requirements','None')}

Generate a complete floor plan design package. Return ONLY this JSON:
{{
  "design_concept": "Detailed 3-4 paragraph space planning concept: zones, circulation, natural light strategy, furniture placement logic and how the layout supports the client's lifestyle",
  "style_name": "Layout style (e.g. 'Open Plan Contemporary', 'Classic Defined Zones')",
  "color_scheme": {{"primary":"#hex","secondary":"#hex","accent":"#hex","neutral":"#hex","description":"color zoning strategy"}},
  "materials_suggestions": [
    {{"category":"Flooring|Partition|Ceiling|Built-ins|Furniture","item":"specific item","description":"how it defines zones","estimated_cost_per_unit":80,"unit":"sq ft|piece","quantity_estimate":100,"total_estimate":8000,"where_to_buy":"retailer","alternatives":["budget","premium"]}}
  ],
  "floor_plan_zones": [
    {{"zone":"Living","area_sqft":250,"position":"North-facing","furniture":["Sofa","Coffee table","TV unit"],"notes":"Natural light from east window"}},
    {{"zone":"Dining","area_sqft":150,"position":"Central","furniture":["6-seat dining table"],"notes":"Adjacent to kitchen"}}
  ],
  "traffic_flow": "Description of how people move through the space — entry, main routes, secondary routes, dead ends avoided",
  "estimated_cost_breakdown": {{
    "labor":{{"demolition":500,"partitions":3000,"flooring_install":4000,"total":7500}},
    "materials":{{"total":18000}},
    "contingency_10_percent":2550,
    "grand_total_min":22000,"grand_total_max":30000
  }},
  "shopping_list": [{{"item":"name","category":"Furniture|Lighting|Storage","quantity":1,"unit":"piece","estimated_price":400,"priority":"essential|recommended|optional","notes":""}}],
  "design_phases": [{{"phase":1,"name":"Demo & Structural","duration_days":4,"description":"...","tasks":["Remove walls","Check structural"]}}],
  "contractor_brief": "3-4 paragraph brief covering structural changes, MEP (mechanical, electrical, plumbing) implications, material specifications and sequencing",
  "compatibility_notes": "Structural constraints, load-bearing walls, plumbing/electrical positions",
  "key_features": ["Open sight lines","Dedicated zones","Natural light maximized","Storage integrated","Flexible layout"],
  "image_prompt": "Professional architectural floor plan render or bird's eye view of the space, showing furniture placement and room zones, clean lines, 2-3 sentences"
}}"""
        return self._call_claude(prompt)

    # ── Helpers ──────────────────────────────────────────────────────

    def _call_claude(self, prompt):
        try:
            msg = self.client.messages.create(
                model=self.model, max_tokens=4096,
                system="You are an expert designer. Always return valid JSON only — no markdown, no preamble.",
                messages=[{"role":"user","content":prompt}],
            )
            raw   = msg.content[0].text
            tokens = msg.usage.input_tokens + msg.usage.output_tokens
            parsed = self._parse(raw)
            parsed['tokens_used'] = tokens
            return parsed
        except anthropic.APIError as e:
            return {"error": str(e), "tokens_used": 0}

    def _clean_json(self, text):
        text = text.strip()
        if "```json" in text: text = text.split("```json")[1].split("```")[0].strip()
        elif "```" in text:   text = text.split("```")[1].split("```")[0].strip()
        return text

    def _parse(self, raw):
        try:
            data = json.loads(self._clean_json(raw))
            return {
                "design_concept":          data.get("design_concept",""),
                "style_name":              data.get("style_name",""),
                "color_scheme":            data.get("color_scheme",{}),
                "materials_suggestions":   data.get("materials_suggestions",[]),
                "estimated_cost_breakdown":data.get("estimated_cost_breakdown",{}),
                "shopping_list":           data.get("shopping_list",[]),
                "design_phases":           data.get("design_phases",[]),
                "floor_plan_zones":        data.get("floor_plan_zones",[]),
                "traffic_flow":            data.get("traffic_flow",""),
                "contractor_brief":        data.get("contractor_brief",""),
                "compatibility_notes":     data.get("compatibility_notes",""),
                "key_features":            data.get("key_features",[]),
                "image_prompt":            data.get("image_prompt",""),
                "error": None,
            }
        except json.JSONDecodeError as e:
            return {"design_concept": raw, "error": f"Parse error: {e}", "raw": raw}
