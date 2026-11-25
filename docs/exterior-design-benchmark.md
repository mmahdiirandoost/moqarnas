# Exterior design benchmark: renovation apps (October 2026)

This compares our 3D Exterior Designer with the leading exterior and curb-appeal renovation tools, and lists what we changed as a result. See also the [interior benchmark](interior-design-benchmark.md).

## Apps compared

| App | Positioning | Strengths we looked at |
|---|---|---|
| **Hover** | Pre-construction app for roofing and siding contractors | Phone photos become a measured 3D model; material lists and estimates for roofing and siding; good/better/best packages; proposals generated from the estimate and signed on the spot; real products (GAF, James Hardie, Alside) |
| **GAF Virtual Home Designer, Provia Visualizer, Westlake Royal HomePlay** | Manufacturer visualizers | Upload a photo of your own house, then swap roofing, siding, trim and colours |
| **Chief Architect / Home Designer** | Professional and DIY CAD | Detailed roof and wall modelling, elevations, exterior materials |
| **Houzz Pro** | Designer and remodeler platform | Selections, estimates, client proposals |

Sources: [Hover product](https://hover.to/product), [Hover material list FAQs](https://help.hover.to/en/articles/8120290-material-list-faqs), [Hover estimate questions](https://help.hover.to/en/articles/8120290-common-estimate-questions-from-construction-pros), [Hover on Capterra](https://capterra.com/p/239375/HOVER/reviews/), [5 apps for visualizing your home's future (Renoworks)](https://www.rooferscoffeeshop.com/post/5-apps-for-visualizing-your-homes-future), [Gitnux 2026 exterior software](https://gitnux.org/best/home-exterior-design-software/), [12 free exterior visualizers](https://www.architecturelab.net/home-exterior-visualizer/).

What reviewers ask for: Hover reviewers want **all colour and material options on the 3D model** and the ability to **add or remove doors, windows and shutters**. Our parametric model already does both.

## Feature matrix

✅ = has it · ◐ = partly · ✗ = missing. Columns before = our app before this change, after = our app after it.

| Capability | Hover | Manufacturer visualizers | Chief Architect | Ours before | Ours after |
|---|---|---|---|---|---|
| Editable 3D house (roof, floors, garage, porch, windows) | ◐ fixed from the scan | ✗ photo only | ✅ | ✅ | ✅ |
| Every material on the 3D model, tintable | ◐ | ◐ one brand | ✅ | ✅ | ✅ |
| **Start from a photo of your house** | ✅ scan | ✅ | ✗ | ✗ | ✅ photo overlay + AI reading of floors, roof, materials |
| **Order quantities with waste** (roofing and siding squares, gutters, downspouts, ridge cap, drip edge, underlayment) | ✅ | ✗ | ◐ | ◐ areas × price only | ✅ |
| **Good / Better / Best packages** | ✅ | ✗ | ✗ | ✗ | ✅ one click, shown in the proposal |
| Selections, estimate, proposal, e-signature | ✅ | ✗ | ✗ | ✅ | ✅ |
| **Keep existing surfaces** (price only what changes) | ✅ edit scope | ✗ | ✗ | ◐ untick lines | ✅ per surface |
| **Material and roof review** (minimum pitch per roofing, membrane on pitched roof, low trim contrast, no overhang on timber) | ✗ | ✗ | ✗ | ✗ | ✅ (none of these tools offer it) |
| **House orientation**: sun and shadows for the real facing | ✗ | ✗ | ✅ | ✗ | ✅ |
| Undo / redo | ✅ | ✗ | ✅ | ✅ | ✅ |
| Measured from LiDAR or photogrammetry | ✅ | ✗ | ✗ | ✗ | ✗ |

## What we changed

1. **Takeoff in trade units.** Each surface is priced on the order quantity, meaning the area plus a waste factor for that kind of material. Typical factors are 10–15% for shingles and tiles, about 10% for siding, about 5% for masonry and render, and 15% for hip roofs because of the cuts. Roofing and siding also show **squares** (100 sq ft). The roof adds **gutters, downspouts, ridge/hip cap, drip edge and underlayment**, measured from the eaves, rakes, ridges and hips of the 3D roof. Every accessory is a priced selection line, so its price can be changed or the line left out.
2. **Good / Better / Best packages.** These are built automatically from the current design: the cheapest and the most premium alternative in the same material family for every surface, with totals side by side. One click applies a package. The proposal shows the three options so the client can choose.
3. **Exterior design review.** It checks:
   - minimum roof pitch for each roofing material (asphalt and wood shingles about 18°, clay tile about 17°, slate about 20°, corrugated metal about 5°)
   - membranes and green roofs on steep roofs
   - shingles or tiles on a flat roof
   - timber or render walls with no overhang
   - trim with too little contrast to the walls
   - too many different wall and roof materials
4. **Photo of your house.** Upload it as a reference and compare it with the 3D view as an overlay. Optionally Claude reads the photo for floors, roof shape and pitch, garage, porch, chimney, windows per floor, and wall and roof materials and colours, then applies them.
5. **Keep existing.** Mark a surface as staying as it is, and it drops out of the estimate. This is useful when only the roof or the siding is being redone.
6. **Orientation.** Set which way the front faces (N/E/S/W), so the sun, shadows and time of day match the real site.

## Not done yet

- **Measured 3D from a phone scan (LiDAR or photogrammetry).** This needs native mobile capture.
- **Real manufacturer catalogues (GAF, James Hardie…).** This needs licensing and product feeds; the prices are indicative today.
- **Photoreal AI render of the result on the photo.** This needs an image-generation model.
