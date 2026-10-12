# Default furniture catalogue seeded on first run.
# Run: POST /api/room3d/seed/ (admin only)

SEED_FURNITURE = [
    # ── Sofas ──────────────────────────────────────────────────────────
    {'name': 'Modern 3-seat Sofa', 'category': 'sofa', 'style': 'modern',
     'color': 'light grey', 'material': 'Fabric upholstery, solid wood legs',
     'width_cm': 220, 'depth_cm': 90, 'height_cm': 85,
     'geometry_type': 'box', 'color_hex': '#B0A898', 'price_estimate': 1200,
     'description': 'Clean-lined contemporary sofa with tapered oak legs'},

    {'name': 'Boucle Corner Sofa', 'category': 'sofa', 'style': 'minimalist',
     'color': 'cream', 'material': 'Boucle fabric, chrome legs',
     'width_cm': 280, 'depth_cm': 160, 'height_cm': 80,
     'geometry_type': 'box', 'color_hex': '#EDE8DF', 'price_estimate': 2800,
     'description': 'Luxurious boucle L-shaped sofa'},

    {'name': 'Chesterfield Sofa', 'category': 'sofa', 'style': 'traditional',
     'color': 'dark green', 'material': 'Genuine leather, solid hardwood',
     'width_cm': 200, 'depth_cm': 85, 'height_cm': 90,
     'geometry_type': 'box', 'color_hex': '#2D5016', 'price_estimate': 3500,
     'description': 'Classic buttoned Chesterfield in hunter green leather'},

    # ── Chairs ─────────────────────────────────────────────────────────
    {'name': 'Eames Style Lounge Chair', 'category': 'chair', 'style': 'mid_century',
     'color': 'walnut / black', 'material': 'Moulded plywood, leather cushions',
     'width_cm': 83, 'depth_cm': 84, 'height_cm': 85,
     'geometry_type': 'box', 'color_hex': '#3D2B1F', 'price_estimate': 950,
     'description': 'Iconic mid-century lounge chair with ottoman'},

    {'name': 'Accent Armchair', 'category': 'chair', 'style': 'modern',
     'color': 'mustard yellow', 'material': 'Velvet upholstery, solid oak',
     'width_cm': 75, 'depth_cm': 78, 'height_cm': 82,
     'geometry_type': 'box', 'color_hex': '#C9A227', 'price_estimate': 650,
     'description': 'Statement armchair in rich mustard velvet'},

    # ── Tables ─────────────────────────────────────────────────────────
    {'name': 'Dining Table (6-seater)', 'category': 'table', 'style': 'scandinavian',
     'color': 'white oak', 'material': 'Solid white oak',
     'width_cm': 180, 'depth_cm': 90, 'height_cm': 75,
     'geometry_type': 'box', 'color_hex': '#D4B896', 'price_estimate': 1800,
     'description': 'Minimalist Scandinavian dining table in white oak'},

    {'name': 'Coffee Table', 'category': 'table', 'style': 'modern',
     'color': 'black', 'material': 'Powder-coated steel, tempered glass top',
     'width_cm': 120, 'depth_cm': 60, 'height_cm': 40,
     'geometry_type': 'box', 'color_hex': '#2C2C2C', 'price_estimate': 450,
     'description': 'Low-profile steel and glass coffee table'},

    {'name': 'Marble Coffee Table', 'category': 'table', 'style': 'modern',
     'color': 'white marble', 'material': 'Carrara marble top, brass legs',
     'width_cm': 100, 'depth_cm': 55, 'height_cm': 38,
     'geometry_type': 'cylinder', 'color_hex': '#F0ECE8', 'price_estimate': 1200,
     'description': 'Round marble coffee table with brushed brass base'},

    {'name': 'Work Desk', 'category': 'table', 'style': 'minimalist',
     'color': 'white', 'material': 'Lacquered MDF, steel legs',
     'width_cm': 140, 'depth_cm': 70, 'height_cm': 75,
     'geometry_type': 'box', 'color_hex': '#F5F5F3', 'price_estimate': 550,
     'description': 'Clean minimalist home office desk'},

    # ── Beds ───────────────────────────────────────────────────────────
    {'name': 'King Platform Bed', 'category': 'bed', 'style': 'modern',
     'color': 'dark walnut', 'material': 'Solid walnut, linen headboard',
     'width_cm': 200, 'depth_cm': 215, 'height_cm': 90,
     'geometry_type': 'box', 'color_hex': '#4A3728', 'price_estimate': 2200,
     'description': 'Low-profile platform bed with upholstered headboard'},

    {'name': 'Queen Bed Frame', 'category': 'bed', 'style': 'scandinavian',
     'color': 'white oak', 'material': 'Solid oak, slatted base',
     'width_cm': 170, 'depth_cm': 210, 'height_cm': 95,
     'geometry_type': 'box', 'color_hex': '#C8A882', 'price_estimate': 1600,
     'description': 'Scandinavian bed frame with storage drawers'},

    # ── Storage ────────────────────────────────────────────────────────
    {'name': 'Wardrobe (3-door)', 'category': 'storage', 'style': 'minimalist',
     'color': 'white', 'material': 'MDF, mirror panels',
     'width_cm': 180, 'depth_cm': 60, 'height_cm': 220,
     'geometry_type': 'box', 'color_hex': '#F5F5F5', 'price_estimate': 900,
     'description': 'Full-height wardrobe with mirrored sliding doors'},

    {'name': 'Bookshelf (tall)', 'category': 'storage', 'style': 'industrial',
     'color': 'black steel / oak', 'material': 'Powder-coated steel, solid oak shelves',
     'width_cm': 90, 'depth_cm': 30, 'height_cm': 200,
     'geometry_type': 'box', 'color_hex': '#1A1A1A', 'price_estimate': 680,
     'description': 'Industrial metal bookshelf with 5 solid oak shelves'},

    {'name': 'Sideboard', 'category': 'storage', 'style': 'mid_century',
     'color': 'teak', 'material': 'Solid teak, brass handles',
     'width_cm': 160, 'depth_cm': 45, 'height_cm': 75,
     'geometry_type': 'box', 'color_hex': '#7B4F2E', 'price_estimate': 1400,
     'description': 'Mid-century credenza in solid teak'},

    # ── Lighting ───────────────────────────────────────────────────────
    {'name': 'Pendant Light (single)', 'category': 'lighting', 'style': 'modern',
     'color': 'brushed brass', 'material': 'Spun brass shade, fabric cord',
     'width_cm': 40, 'depth_cm': 40, 'height_cm': 120,
     'geometry_type': 'cylinder', 'color_hex': '#C9A64A', 'price_estimate': 280,
     'description': 'Brushed brass pendant light, adjustable height'},

    {'name': 'Floor Lamp', 'category': 'lighting', 'style': 'modern',
     'color': 'matte black', 'material': 'Steel, fabric shade',
     'width_cm': 30, 'depth_cm': 30, 'height_cm': 165,
     'geometry_type': 'cylinder', 'color_hex': '#2A2A2A', 'price_estimate': 220,
     'description': 'Adjustable arc floor lamp in matte black'},

    {'name': 'Sputnik Chandelier', 'category': 'lighting', 'style': 'mid_century',
     'color': 'gold', 'material': 'Brass arms, glass bulbs',
     'width_cm': 80, 'depth_cm': 80, 'height_cm': 60,
     'geometry_type': 'sphere', 'color_hex': '#D4A840', 'price_estimate': 680,
     'description': 'Retro sputnik chandelier with 18 arms'},

    # ── Rugs ───────────────────────────────────────────────────────────
    {'name': 'Wool Area Rug (2×3m)', 'category': 'rug', 'style': 'bohemian',
     'color': 'terracotta / cream', 'material': '100% wool, hand-tufted',
     'width_cm': 200, 'depth_cm': 300, 'height_cm': 2,
     'geometry_type': 'plane', 'color_hex': '#C4694A', 'price_estimate': 620,
     'description': 'Handmade Moroccan-style wool area rug'},

    {'name': 'Jute Rug (2×2.5m)', 'category': 'rug', 'style': 'scandinavian',
     'color': 'natural', 'material': 'Natural jute',
     'width_cm': 200, 'depth_cm': 250, 'height_cm': 1,
     'geometry_type': 'plane', 'color_hex': '#C8A97A', 'price_estimate': 280,
     'description': 'Natural jute flat-weave rug'},

    # ── Plants & Decor ─────────────────────────────────────────────────
    {'name': 'Large Potted Plant', 'category': 'plant', 'style': 'modern',
     'color': 'green / terracotta', 'material': 'Live plant, ceramic pot',
     'width_cm': 50, 'depth_cm': 50, 'height_cm': 160,
     'geometry_type': 'cylinder', 'color_hex': '#3D7A3D', 'price_estimate': 120,
     'description': 'Fiddle-leaf fig or similar large indoor plant'},

    {'name': 'Small Cactus Cluster', 'category': 'plant', 'style': 'minimalist',
     'color': 'green', 'material': 'Succulents, concrete pots',
     'width_cm': 30, 'depth_cm': 30, 'height_cm': 40,
     'geometry_type': 'cylinder', 'color_hex': '#5A8A3C', 'price_estimate': 45,
     'description': 'Cluster of desert cacti in concrete planters'},

    # ── Bathroom ───────────────────────────────────────────────────────
    {'name': 'Freestanding Soaking Tub', 'category': 'bathtub', 'style': 'modern',
     'color': 'matte white', 'material': 'Acrylic, polished chrome fittings',
     'width_cm': 170, 'depth_cm': 80, 'height_cm': 60,
     'geometry_type': 'box', 'color_hex': '#F5F5F5', 'price_estimate': 2400,
     'description': 'Oval freestanding soaking tub with floor-mounted tap'},

    {'name': 'Walk-in Shower', 'category': 'shower', 'style': 'minimalist',
     'color': 'glass / chrome', 'material': 'Frameless glass, chrome fixtures',
     'width_cm': 120, 'depth_cm': 90, 'height_cm': 210,
     'geometry_type': 'box', 'color_hex': '#D8E8F0', 'price_estimate': 3200,
     'description': 'Frameless walk-in shower with rain head'},

    {'name': 'Double Vanity', 'category': 'sink', 'style': 'modern',
     'color': 'white / brass', 'material': 'Ceramic basins, oak cabinet',
     'width_cm': 150, 'depth_cm': 55, 'height_cm': 85,
     'geometry_type': 'box', 'color_hex': '#E8E0D8', 'price_estimate': 2800,
     'description': 'Double vessel sink vanity with oak base and brass taps'},

    # ── Kitchen ────────────────────────────────────────────────────────
    {'name': 'Kitchen Island', 'category': 'kitchen_unit', 'style': 'modern',
     'color': 'dark navy / marble', 'material': 'Lacquered MDF, marble top',
     'width_cm': 160, 'depth_cm': 90, 'height_cm': 90,
     'geometry_type': 'box', 'color_hex': '#1C2B3A', 'price_estimate': 3600,
     'description': 'Large kitchen island with marble worktop and barstool overhang'},

    {'name': 'Refrigerator (French Door)', 'category': 'appliance', 'style': 'modern',
     'color': 'stainless steel', 'material': 'Brushed stainless steel',
     'width_cm': 90, 'depth_cm': 70, 'height_cm': 180,
     'geometry_type': 'box', 'color_hex': '#A8A8A0', 'price_estimate': 2200,
     'description': 'French door fridge with bottom freezer'},
]
