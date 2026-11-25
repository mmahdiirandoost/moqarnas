# Interior design benchmark — renovation apps (October 2026)

This compares our 3D Interior Designer with the leading interior and renovation planning apps, and lists what we changed as a result.

## Apps compared

| App | Positioning | Strengths we looked at |
|---|---|---|
| **Houzz Pro** | Pro platform for designers and remodelers | 3D floor planner, selections boards, mood boards, estimates, client proposals with online approval |
| **Planner 5D** | Most-recommended consumer and pro planner | 2D/3D editing, AI designer and Smart Wizard (auto-furnish by room function and size), shopping list with cost estimate and budget vs luxury swap, 360° walkthroughs |
| **RoomSketcher** | Floor plans for pros and homeowners | Live 3D walkthrough next to the 2D plan, measurements and total area, furniture library with drag-and-drop, AI render (2026) |
| **Coohom / HomeByMe** | Rendering and brand catalogues | Photoreal renders, real product catalogues |
| **magicplan** | On-site renovation | Room scan to floor plan, estimates and reports |

Sources: [Planner 5D](https://planner5d.com/blog/how-professional-designers-use-planner-5d-features/), [Planner 5D AI](https://planner5d.com/use/ai-house-design), [RoomSketcher on GetApp](https://www.getapp.com/sales-software/a/roomsketcher/), [RoomSketcher floor plan tools 2026](https://www.roomsketcher.com/blog/best-floor-plan-software-tools/), [iTechGuides 2026 roundup](https://www.itechguides.com/best/3d-home-design-software/), [Techjockey 2026 roundup](https://www.techjockey.com/blog/?p=57343).

## Feature matrix

✅ = has it · ◐ = partly · ✗ = missing. Columns before = our app before this change, after = our app after it.

| Capability | Houzz Pro | Planner 5D | RoomSketcher | Ours before | Ours after |
|---|---|---|---|---|---|
| Rooms on a 2D plan, connected in 3D | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Furniture on the 2D plan** (move it there too) | ✅ | ✅ | ✅ | ✗ | ✅ |
| **Dimensions on the plan** (wall lengths, area) | ✅ | ✅ | ✅ | ◐ room label only | ✅ dimension lines |
| **Undo / redo** | ✅ | ✅ | ✅ | ✗ | ✅ |
| Walk through the design | ◐ | ✅ 360° | ✅ Live 3D | ◐ eye-level orbit | ✅ keyboard walk |
| Priced materials and furniture, editable prices | ✅ | ◐ shopping list | ✗ | ✅ | ✅ |
| **Budget target, over/under** | ✅ | ◐ budget/luxury swap | ✗ | ✗ | ✅ |
| Selections with status and approval | ✅ | ✗ | ✗ | ✅ | ✅ |
| Mood board | ✅ | ✗ | ✗ | ✅ | ✅ |
| **Saved views (renders) in the proposal** | ✅ | ✅ renders | ✅ 3D photos | ◐ thumbnail only | ✅ |
| Client proposal and e-approval | ✅ | ✗ | ✗ | ✅ | ✅ |
| **Design options (duplicate to compare)** | ✅ | ✅ | ✅ | ✗ | ✅ |
| AI auto-furnish from a brief | ◐ | ✅ | ◐ | ✅ catalogue-priced | ✅ |
| **Automatic design review** (clearances, blocked doors, kitchen work triangle, missing essentials) | ✗ | ✗ | ✗ | ✗ | ✅ (none of the three offer this) |
| Photoreal AI render | ◐ | ✅ | ✅ | ✗ | ✗ (needs an image model, see below) |
| Room scan (LiDAR) | ◐ | ✅ AR | ✗ | ◐ photo only | ◐ |
| Imperial units | ✅ | ✅ | ✅ | ✗ | ✗ (next) |

## What we changed

1. **Undo / redo** for every change (Ctrl/⌘ Z, Shift+Ctrl/⌘ Z or Ctrl Y, plus buttons). Fast edits such as dragging are grouped into one step.
2. **Furniture on the 2D floor plan.** Every piece appears to scale and can be dragged on the plan. The plan also shows dimension lines for the selected room.
3. **Design review.** A rule-based checker flags:
   - furniture blocking a door swing or covering a window
   - pieces that overlap
   - missing walking clearance in front of beds, wardrobes, kitchen units, toilets and vanities
   - a kitchen work triangle that is too tight or too spread out
   - rooms that can't be reached
   - missing essentials, such as a kitchen without a sink
   - habitable rooms without a window

   Clicking an issue selects the piece. None of the three leading apps do this, and designers usually catch these problems by eye.
4. **Budget target.** You set a budget per design. The Selections view and the top bar show how much is used and whether it's over or under.
5. **Walk-through.** From the Walk-in view, W A S D or the arrow keys walk through the home at eye height.
6. **Saved views.** "Add view" saves the current 3D camera image to the mood board, and the proposal shows it to the client.
7. **Design options.** "Save as option" duplicates the design so the client can compare A and B.

## Not done yet

- **Photoreal AI render.** This needs an image-generation model. Claude doesn't produce images, so it means a separate provider, which is a product and cost decision.
- **Imperial units.** This is display-only and touches every dimension label. It's the next most-requested basic feature.
- **Room scan from LiDAR or AR.** This needs native mobile work.
