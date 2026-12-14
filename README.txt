titan25t_com

Offline sheet metal planning and clearance studies for the Titan 25T.
Open Titan25T_Part_Review.html in a browser. Run the automated tests
from the project root with node --test tests/*.test.cjs

Project branches
  titan25t_com_development
  titan25t_com_staging
  titan25t_com_production

Titan25T project documents

3D CLEARANCE STUDY    /    14 DEC 2026

Titan25T_Part_Review.html
  Open the standalone file in a browser. Select 0.120″ CRS box to load
  the 8 × 6 × 1.5 in example with K = 0.410 and centered P2 / D5 tooling.
  This is a job estimate. The permanent material records are unchanged.

  To screen another supported STEP, review its dimensions and K-factor.
  Choose a centered setup for each bend in Tonnage review or use the
  P2 + D5 shortcut. Choose Check all orders. There are 24 orders for a
  box, two for a channel or Z, and one for an angle. The original Flat
  and B1–B4 tabs show fixed reference geometry in nominal order.

  Pick an order and select any move and phase in the matrix. A flagged
  overlap opens at a witness position. Drag the Phase slider to inspect
  other positions. Use 3D, side, front or whole-brake views. The phase
  percentage is progress along a geometric path, not elapsed time.

  Play order runs a geometric replay of each outside turn, feed, clamp,
  bend, retraction and removal. Stop or scrub the phase to inspect it.
  Select a turn in the rightmost column for the move into that bend.
  Drag in the 3D view to change the camera. Re-select 3D to reset it.

  Select a contact to show the deepest recorded overlap. For straight
  travel, select an overlap interval to show its midpoint. These windows
  come from clipping relative travel against the separating axes of the
  two solids. Percentages refer to phase progress. Rotational checks use
  discrete positions and can miss contact between samples.

  Compare a different outside dimension with owned tools runs all orders
  for a separate box and uses the current K, radius and motion settings.
  It leaves the original part, selected order and tonnage data unchanged.
  The saved motion study includes the comparison until the inputs change.

  Bend sheets previews the selected sequence with one page per bend.
  Print / Save PDF uses landscape US Letter. Each page shows the incoming
  flange and formed state, its rotation from the previous position, the
  installed spans, the five phase results and draft BendControl fields.
  OPEN means there is no verified entry. Save study exports all order
  summaries and the selected order's details without accepting geometry.
  Geometry drafts also retain the current study when available.

BACKGAUGE FINGERS    /    BEFORE EACH INSERTION

  Read Finger changes in bend order for the selected sequence. Each
  sheet shows the incoming setup at the top and the next action after
  removal at the bottom. The replay highlights the current row.

  INITIAL SET gives both finger centers in inches from bed center as
  viewed by the operator. Negative is left and positive is right. E is
  the common projection from the block front to the lower stop. Gap is
  the clear distance between the two modeled 2 in fingers.

  KEEP BOTH means the manual positions carry over from the previous
  bend. MOVE LEFT or MOVE RIGHT names the finger to move. The separate
  distance and direction describe its travel. MOVE BOTH gives both
  changes. RESET BOTH E changes both projections. Read the powered X
  depth and R height separately, including any datum reminder.
  HOLD flags a finger setup problem. VERIFY BOTH follows an invalid
  setup. Only the installed positions are modeled. The path taken to
  reposition a finger and access to its lock are outside the study.

  Under Motion inputs and tool profiles, open Finger positions by bend.
  Enter absolute targets or leave cells blank to use shared defaults.
  Fit one setup and clear overrides replaces all individual settings
  with a shared candidate if one fits edge widths, the review buffer,
  the 7/16 in minimum gap and modeled X travel. Run Check all orders
  again to assess contact. Targets stay with their bend ID. Choosing
  a different sequence recalculates every change and its direction.

MINIMIZE FINGER SHIFTS

  Run Check all orders and select a bend order. Under Finger changes in
  bend order, choose Minimize finger shifts. The preview compares the
  current and proposed shift counts, order and positions. Use in study
  updates the inputs, replay, sheets and exports. Record result in study
  stores a matching result. Dismiss leaves the study as it was.

  The search keeps the selected order and any per-bend entries by
  default. Check Compare all bend orders to consider a new sequence.
  Check Allow changes to per-bend entries to let the search replace
  them. Blank cells are free to vary. The shared settings are preferences.
  Change an input and repeat the motion check to start a new search.

  One shift means one pause between bends to move either or both
  fingers or adjust projection E. Initial setup, powered X/R moves
  and datum checks do not count. The planner fits both 2 in fingers
  on the active edge with the selected review margin and at least
  7/16 in between them. It checks the frame, E limits, X/R travel
  and interference at the same phases and resolution as the study.

  For each order the planner looks for a shared setup first. If needed,
  it uses dynamic programming to minimize changes across all bends.
  Across orders it prioritizes fewer blocked bends, hit phases and punch
  end conflicts before shift count. Ties favor fewer adjustments, less
  travel and positions closer to the shared settings. A projection
  change adjusts both fingers. The search keeps the current order
  when all scores tie.

  The minimum applies to the modeled ranges. The search rounds generated
  range endpoints inward to six decimal places. It conservatively treats
  a partial obstruction at block height as spanning the usable edge.
  The five-phase check runs again for changed positions. Contact between
  the rising edge and the fixed stops still needs review. A blocked order
  remains marked BLOCKED even with zero shifts. The search never approves
  production. Save study includes the applied result for its selected
  order under fingerOptimization.

READING THE RESULTS

  Hit means a modeled overlap. Gauge is contact of the rotating active
  edge with a fixed finger during forming. Near flags a separating-axis
  gap inside the chosen review margin. No hit is limited to the tested
  geometry and samples. The margin is a display threshold, not a
  prescribed clearance. Contacts and uncertain results require review.
  An invalid setup or overlap other than the flagged gauge contact blocks
  the modeled order. Compare orders by blocked moves, hit phases, punch
  end conflicts and caution counts. Fewer finger relocations break a tie.
  There is no automatic release.

  Choose Motion inputs and tool profiles to change the angular increment,
  recovery, start gap, additional retract, exit lift, finger projection E,
  lateral centers, installed D1 + H1 height, D5 opening or punch contour.
  A blank retract models return to the saved STEP pose. No trial value is
  a suggested controller setting. Changing D5 opening clears affected
  force and rating evidence. The imported radius remains a design input.
  The hypothetical P2 section is available once in any single setup and
  can be reused between moves. It never changes the owned inventory.

BOX-01    /    0.120 IN COLD-ROLLED STEEL

step_files/BOX-01_CRS120.step
documents/BOX-01_CRS120_Bend_Review.pdf
documents/BOX-01_CRS120_draft.json
  Original model, pre-simulation review and planning assumptions.
  The earlier PDF records the initial projection check.

documents/BOX-01_CRS120_motion.json
documents/BOX-01_CRS120_trial_motion.json
  The two studies use 0.5° angular steps, 0.8° assumed springback and
  1.024 in D5, with B1, B2, B3, B4 selected. The owned P2 sections total
  8 in and 6 in. Each of the 24 orders has a modeled conflict. Adding
  one hypothetical 5.500 in P2 section gives 7.500 in with a 2 in piece
  and 5.500 in alone. This removes the modeled punch-end overlaps across
  all orders. Fixed-stop contact and small die gaps still require review.
  The owned-tool export also compares a 6.500 in outside Y. With the
  other dimensions unchanged, four orders avoid blocking hits or limits.
  All still require review. The 6.000 in design remains the job of record.

  Both studies compare all 24 orders for finger shifts. The modeled
  minimum is zero for the selected sequence. Both studies start with
  centers at -1.500 and +1.500 in and a 1.000 in clear gap. E is 3.4375 in.
  B2, B3 and B4 show KEEP BOTH. The die sections change between B2 and
  B3, so the sheet flags a datum check.
  Modeled X = 1.38238 in and R = 0.000 in throughout. The unchanged
  setup does not resolve the finger contact flagged during forming.

  The trial is a geometry comparison. Tool availability, dimensions,
  support, load ratings and suitability have not been established.

MODEL BASIS AND LIMITS

  The program uses 3D solids with a finite width along the bed and convex
  sections in the depth-height plane. It checks overlaps on the bed axis
  and on each section's face normals. Straight feed, clamping, ram travel,
  lift and withdrawal use swept convex hulls. The forming path conserves
  neutral arc length, tilts both legs against the V shoulders and includes
  planned overbend, recovery and a pivot on the front shoulder. Angular
  samples can miss intermediate contacts. Side bends use enclosing arc
  slices. Normal die support and intended forming tangencies are allowed.
  Axis gaps and overlaps are model diagnostics, not measured clearances.

  The part withdraws toward the operator before any reorientation. The
  study bounds the turn with a sphere around the web center beyond the
  modeled equipment. The surrounding shop, handling supports and operator
  are outside this model. Check that the required space is actually free.

  Geometry comes from step_files/machine(3).step and the project tooling
  and backgauge worksheets. The HTML embeds simplified station envelopes
  derived from that STEP, including a conservative frame throat. It does
  not reread a replacement machine STEP automatically. The saved ram
  position gives 7.480315 in from bare table to ram. The lower gauge
  reference is flush with the die top. Travel retains 0.500 in margins.
  Simulated finger positions replace the wide spacing in the saved pose.

  Tool angles and heights follow the project catalog. Body widths, necks,
  tip shapes and V shoulders are approximations. A common punch contour
  can be entered as Z, front Y, rear Y rows in inches, starting at the
  tip and ending at its seating plane. Positive Y is rearward. The same
  profile runs to both ends. Without installed D1 height the bare body
  gives only an optimistic opening. D5 has conflicting catalog values.
  Web holes are treated as filled. Only a single centered station is
  modeled. There is no forming force solver, deformation or springback
  calibration, machine control, automatic release or safety certification.

BOX-01 DEMONSTRATION    /    11 DEC 2026

Titan25T_Part_Review.html opens with the example box. Select Flat or B1
through B4 to inspect the successive folds. Select Channel to return to
the earlier example. The box views keep the part in a fixed orientation.
These tabs show geometry only. Use the 3D study for machine motion.

step_files/BOX-01.step
  Example solid, outside 8 x 6 x 1.5 in, thickness 0.060 in and inside
  radius 0.100 in. The reader supports rectangular bases with four full
  90-degree walls of equal height, one bend radius, square open corners
  at the tangencies and no holes. Other reliefs remain unsupported.

documents/BOX-01_Review.pdf
documents/BOX-01_draft.json
  Review drawing and geometry-only test export. K = 0.400 is illustrative.
  Each bend uses its own engaged length. The example remains on HOLD.
  The drawing includes two separate tooling trials. The draft leaves the
  material and setup unassigned. Neither file releases work for production.

CURRENT TOOLING    /    11 DEC 2026

documents/Titan_Tooling_Inventory.md
  All 40 purchased pieces are assumed received for planning. P1, P2
  and D1 span 33 in each. P3, P5 and D5 span 15 in each. P4 and D2
  through D4 span 4 in each. H1 has six 6 in sections, 36 in total.
  Both gooseneck punches cover the BOX-01 bend lengths. Check end fit,
  tool ratings and full motion separately.

CURRENT TONNAGE REVIEW    /    11 DEC 2026

documents/Titan25T_Tonnage_Review.pdf
  Shop limits for Fusion_Sheet_Metal.pdf, steps C.5 through C.9.
  At 0.375 in or thicker in either nominal or reviewed stock, limit
  every material to 20 tons total and 10 tons per ram. Apply the 20%
  reduction once to the applicable bend length. The 3/8 and 1/2 in
  mild steel caps are 12 and 7.2 in. Always check the full calculated
  load. A chart entry alone cannot qualify a setup.

Titan25T_Part_Review.html
  Open locally. Review the formed STEP dimensions, enter stock details
  and check each bend against BendControl and documented tool ratings.
  Tool dimensions use the manufacturer values. Field checks can follow.
  The reference chart adds no material records.

  REJECT means an exceeded limit. HOLD means missing evidence or an
  example part. Either blocks a passed export. A draft keeps the reasons.
  Only PASS on every bend allows a passed review after geometry acceptance.
  Review files never authorize production. K-factor calibration and full
  motion clearance remain separate checks.

tests/Titan25T_Tonnage.test.cjs
tests/Titan25T_Motion.test.cjs
  Run from the project root with node --test tests/*.test.cjs
  This includes the motion, UI, export, STEP and load regression tests.

ORIGINAL DOCUMENT INDEX    /    ORIGINAL PACKAGE PATHS

CURRENT DOCUMENTS

Fusion_Sheet_Metal.pdf
  Five-page procedure, including adding materials, adding tools, and the
  sequence of operations. Retains the current table design.

Titan_Tooling_Measurement_Worksheets.pdf
  Six-page fillable dimension worksheets, with two profiles per page.

Titan_Backgauge_Travel_Measurements.pdf
Titan_Backgauge_Travel_Measurements.png
  Current saved travel diagram in PDF and image formats, including the
  2.363-inch die-body width and half-inch margins at each end of travel.

MACHINE

Machine/machine(3).step
  Latest supplied machine model.

REFERENCE CONCEPTS

Reference_Concepts/titan_backgauge_setting_fixture.svg
Reference_Concepts/titan_backgauge_setting_fixture.png
  Earlier backgauge-setting fixture concept, in vector and image formats.

EARLIER DOCUMENTS

Earlier_Documents/Fusion_Sheet_Metal_Project_Reference.pdf
  Initial two-page Fusion setup reference. The current procedure is
  Fusion_Sheet_Metal.pdf in the main folder.

Earlier_Documents/Titan_Machine_Section_Review.png
Earlier_Documents/Titan_Machine_Updated_Model_Review.png
  Reviews of earlier machine models. Some dimensions have since changed;
  use machine(3).step and the current travel diagram for current geometry.

The eleven project files are copied unchanged. This index was added to
identify the current documents and distinguish the earlier references.
