titan25t_com

Offline sheet metal planning and clearance studies for the Titan 25T.
Open Titan25T_Part_Review.html in a browser. Run the automated tests
from the project root with node --test tests/*.test.cjs

Project branches
  titan25t_com_development
  titan25t_com_staging
  titan25t_com_production

Titan25T project documents

SHEET METAL BEND PLANNER

Titan25T_Part_Review.html
  The Sheet metal rule calculator follows step 10. Choose
  the physical material and enter the measured thickness and longest
  bend line in inches or millimeters. Step 12 displays the starting
  inside radius for Fusion. Step 14 displays the K-factor. Changing units
  converts the dimensions and leaves the K-factor unchanged.
  The calculator screens tooling and estimated load before modeling.
  The STEP analysis selects tooling independently for each bend.

  In stage 2, choose Analyze the bends and drop or select a STEP
  file. Submit one solid in inches or metric units. The file stays
  on the device. Choose Remove or Replace file to change it.

  Once the flat sheet is accepted, select Generate cutting instructions
  to open stage 4. Use a uniform thickness and matching parallel
  faces. The outline and through cuts can include straight lines
  and circular arcs, including round holes and slots. Check the STEP
  material and thickness against the stock. The Round holes section
  flags round through-holes with a diameter below 1.5 times the sheet
  thickness. Test these holes on scrap. Start CAM Setup with the
  original flat body.
  Select Analyze the bends or Generate bending instructions to see
  the current flat outline, opening counts and 0 bends. You can print
  the flat sheet from stage 3. Titan programming stays disabled.
  Choose ← STEP file to return to the upload page. A replacement
  upload immediately clears the previous part and its program.

  For a formed part, upload the folded model with planar faces and
  circular bends. Choose Analyze Bends once the file passes validation.
  Boxes must have four equal-height 90° walls,
  a common inside radius, full edges, square open corners at the base
  tangencies and no cutouts. Dimensions are outside dimensions. B1 and
  B2 follow the longer base edges. B3 and B4 follow the shorter edges.
  The flat dimensions give the bounds of the cross-shaped outline.

  Angles, channels and Z sections can have one or two parallel full
  bends and round through-holes in the web or flanges. Each hole must
  be perpendicular to its panel and lie entirely within the straight
  section. For an angle the longer panel is the web.
  B1 is the original shorter flange. Its inside face defines Side 1.
  Side 2 is the opposite surface. On the diagram A is the base.
  Flanges B through E correspond to B1 through B4 in the original
  geometry, regardless of the order selected by the planner.
  Straight lengths exclude arcs. Angles are finished included angles.
  Hole X starts at the left edge. Web hole Y starts at the B1 web
  tangent. Flange hole Y runs from its bend tangent toward the free edge.

  Each bend checks pre-cut holes on its flange and on the base. For a
  base hole, the straight gap is Y minus the hole radius at B1 and
  web length minus Y minus the hole radius at B2. For a flange hole,
  subtract the hole radius from its distance to that flange's tangent.
  The shop target is 0.75 times the selected V opening. The comparison
  uses unrounded dimensions and excludes the curved portion of the bend.
  Features lists each hole once, with its panel, diameter and result.
  A yellow WARNING shows the extra distance needed to reach the target,
  rounded up to 0.01 in. The diagram marks these holes in amber.
  Holes smaller than 1.5 times the stock thickness also carry a plasma
  warning to test on scrap. A missing die opening gives FAIL because
  clearance cannot be checked. Holes that clear both checks show PASS.
  Check the proposed positions for other holes and panel edges in Fusion.
  The warning does not change fit, removal, or access to instructions.
  Hole distortion is a risk assessment only. It assumes the holes are
  present when forming and cannot predict how much they will change.

  Each bend compares the unrounded inside radius from the STEP with
  the selected die's nominal steel radius or, for stainless, 21% of
  the V opening. For example, the 1.970 in four-way opening gives a
  nominal steel radius of 0.328 in. Matching radii need no action.
  A nonzero difference up to and including 10% of the predicted radius
  in either direction gives a yellow WARNING. A larger difference
  gives that bend a FAIL and blocks stages 3 through 5.
  These estimates are uncalibrated. The planner requests a manual
  check for 6061-T6 or an opening without a matching steel radius.
  The cutting checklist repeats affected bend IDs before unfolding.
  The original design radius still drives development and simulated
  motion. A fit pass cannot confirm the radius that will form.

  The sheet is read-only. Revise the STEP model and reopen it to
  change the job. Check the file name, material and dimensions above
  the sheet. See the stock assumptions below for unlabeled files.

  The planner evaluates 24 orders for a box, two for a channel or Z
  and one for an angle. It selects one order using the owned inventory
  and lists each bend and removal for analysis. The bend IDs match
  the flat pattern. In Generate bending instructions, T1 is the first
  action below Machine setup. T2, T3 and so on show each later change
  of tooling or sections. Shading alternates by row. The front views
  show each centered section in order from the operator's left. The
  sketch on the right shows the tools from the machine's right end.
  On a four-way die it shows all four grooves with the selected V up.

  F1 sets the left and right carriers and the finger projection.
  Later F rows appear only for changes to these manual settings.
  The solid line marks the die.
  Each gray finger has a line across it marking the upper stop and an
  inward point marking the lower stop. Arrows point from the solid
  gray fingers to their dashed targets. Each finger
  can appear near or far from the die and at center or out to its side.
  F1 sets up the first change in each direction independently. With no
  later moves, both fingers start wide at the rear and finish together
  near the die. Use the written settings for distances.
  Open each new bend before entering the backgauge settings in its
  B row. Every bend has absolute X and R targets and a 50 IPM jog
  speed. Powered moves alone never add an F row.

  In each top view, the gauge is at the top. Orange marks the active
  flange and apricot marks the bend. The first top view shows the blank
  on the left. The instructions say which side faces up. For later
  bends, the left image shows the part after removal and the right
  shows how it enters. CW means clockwise as seen from above. The two
  angled views show the part at insertion and after removal.
  The top views share one scale. The angled views share a second scale.

  Click the diagram to enlarge it. Click the animation to open the
  replay in its own viewer with the same timeline and camera angle.
  Press Escape, click × or click outside the viewer to close it.

  Play runs one second per finger move and five seconds per bend.
  Fingers start grey and turn teal during movement. The first approach is illustrative because
  the starting position is unknown. Later moves start at the previous
  settings. The blank starts aligned and turns between bends.
  Each cycle shows insertion, clamp, bend, retraction and removal.
  Playback time is illustrative.
  Pause or drag the timeline to inspect a pose.
  With the timeline focused, use the left and right arrows to move by
  0.25 s, Home to return to the start or End to see the finished pose.
  Select a bend or removal to pause at its start.
  B1 is followed by R1, B2 by R2 and so on, even
  when the planner changes the order. Each removal has its own fit
  result and direction. Drag the view to orbit and double-click the
  enlarged animation to reset the camera. The replay button starts over.

  During replay, yellow marks part surfaces within the required machine
  clearance. Red marks a modeled collision at the displayed position.
  Colors return to normal when the part clears the limit. FAIL covers
  the entire action, so it can stay visible while the part is clear.

  A failed action suggests a change to the model. The planner tests
  free-edge adjustments in 0.01 in increments at the obstructed poses.
  It only shows amounts after the combined changes pass a fresh plan
  including load estimates, tooling, stops, all bends and removal. The suggested
  values describe one modeled solution. A larger edit can change the
  tool selection or cause a different failure. Review design intent
  before editing in Fusion. Only a new STEP changes the loaded part.

  Print shop pack uses landscape US Letter. Each page includes a
  Titan 25T sketch, the flat pattern, machine setup and five action rows.
  Select either drawing to enlarge it. A tooling or finger
  adjustment stays on the same page as its bend. Unused rows are blank.

SETUP AND MODELED FIT

  The material and thickness appear below the filename. Machine setup
  shows the reference edge stop, bend count, K-factor and estimated
  peak load. When the reference changes, each B row names its stop.
  The planner assumes the rams and backgauge are homed. G54 X is zero
  for the selected stop at the die centerline. The upper face is 1 in
  behind the lower tip. Its calibrated reference includes this offset.
  Enter the X value shown. R zero places the finger support shelf
  level with the top of the installed die.

  The lower stop uses R 0.500 in for 0.250 in stock and R 0.395 in
  for other thicknesses. When that setting exceeds R travel or the
  required X exceeds the lower tip's reach, the planner considers the
  upper stop at R 0.000 in. Its shelf must clear the die. Verify the
  selected stop, contact and zeros against the installed tooling.
  https://forum.langmuirsystems.com/uploads/short-url/x3WNsPHrq71vaaYplmuTpNwXWbh.pdf

  The sheet rounds
  dimensions to 0.01 in and backgauge X and R to 0.005 in. These
  display increments do not set part tolerances. BendControl fields
  use 0.1 degree and 0.001 in precision. Verify the actual thickness,
  installed tool heights and controller settings before use.

  B rows show the included angle, compensation, starting clearance,
  additional retract, material thickness, bend width and top side.
  Only 0.250 in AISI 1018 cold-drawn steel identified in the STEP
  gets 3.0 degrees of compensation with direction set to UNDERBENT.
  Other stock starts at 0.0 degrees. The direction is a separate field.
  BendControl material springback and the model's assumed
  0.8 degree recovery are separate from that per-bend correction.
  Starting clearance normally uses 0.250 in above the sheet. For P1
  and D2 the planner tries 0.080 in when the larger clearance exceeds
  the available opening. The model cannot establish finger safety.
  For each bend, the planner
  searches from zero additional retract above the starting position
  in 0.001 in increments, skipping openings ruled out by interference.
  The selected distance feeds the fit checks, replay and printed row.

  T1 names the centered punch, die and any holders. For a four-way
  die, it specifies the V opening to face up. F1 gives the
  initial finger centers and projection E.
  Finger centers are signed distances in inches from bed center as viewed
  by the operator. Negative is left and positive is right. The finger
  bodies may overhang the part. The lower stop requires both inner tips
  on the edge. The upper stop requires overlap with each face. Collision
  and spacing checks still use the full finger bodies. E is the
  common projection from the block front to the lower stop. Changes
  show the new values. An omitted setting carries forward.

  When needed the planner searches for fewer manual shifts across all
  orders. It favors fewer blocked bends and collisions over fewer
  shifts. It rechecks changed positions using the same motion model.
  The path of a manual adjustment and access to the locks are outside
  the study.

  PASS means the model found no blocking issue for that bend. FAIL
  gives a reason. The animation still illustrates failed bends so the
  conflict can be inspected. Some parts cannot be simulated with the
  available tooling. These show failure reasons without a replay.

  The shop minimum is 0.25 in from the part to the ram, clamps, frame,
  table, die holder and backgauge supports throughout each move, including
  turns, overbend, recovery and side removal. A smaller gap fails the
  bend even when the surfaces never touch. The punch, die and fingers
  retain their separate contact and interference checks.

  The model tracks fixed-stop contact during forming separately from
  interference. A modeled fit does not establish actual clearance or tool
  capacity. Estimated loads cannot qualify a setup for production.
  Historical studies and exports below document earlier comparisons.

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
  The earlier study used X = 1.38238 in and the former R = 0.000 in
  throughout. The current planner uses R = 0.395 in for this stock. The unchanged
  setup does not resolve the finger contact flagged during forming.

  The trial is a geometry comparison. Tool availability, dimensions,
  support, load ratings and suitability have not been established.

MODEL BASIS AND LIMITS

  The program uses 3D solids with a finite width along the bed and convex
  sections in the depth-height plane. It checks overlaps on the bed axis
  and on each section's face normals. Straight feed, clamping, ram travel,
  lift and withdrawal use swept convex hulls. The forming path conserves
  neutral arc length, tilts both legs against the V shoulders and includes
  planned overbend, recovery and a pivot on the front shoulder. Side
  bends use enclosing arc slices. The sheet samples forming in steps of
  at most 2°. Tool and finger checks can miss contacts between samples.
  For machine clearance, the sheet checks the shortest 3D distance,
  including diagonal gaps. It bounds motion between angular samples
  and subdivides uncertain intervals. A bend fails if the model cannot
  establish the minimum clearance.
  Normal die support and intended forming tangencies are allowed.
  Axis gaps and overlaps are model diagnostics, not measured clearances.

  If direct withdrawal hits the punch or falls short of the machine
  clearance, the model tests a slide along the bed, right first and
  then left if needed. It partially levels the
  part, lifts it and slides it past the end of the tooling before
  finishing the pivot. It checks the offset pull toward the operator
  and recenters the part outside the press. The replay uses the same
  path. For a tall single bend it also checks sliding the upright part
  clear of the tools, lowering it beside the die, then withdrawing it
  toward the operator with or without a downward tilt of the rear flange.
  Earlier collisions remain failures. Other paths may exist.
  The study bounds the turn with a sphere around the web center beyond the
  modeled equipment. The surrounding shop, handling supports and operator
  are outside this model. Check that the required space is actually free.

  Geometry comes from step_files/machine(3).step and the project tooling
  and backgauge worksheets. The HTML embeds simplified station envelopes
  derived from that STEP, including a conservative frame throat. It does
  not reread a replacement machine STEP automatically. The saved ram
  position gives 7.480315 in from bare table to ram for unmeasured
  setups. The installed four-way die and holder have a measured
  5.636 in from the die shoulder to the raised ram. Subtract only
  punch height to find the fully raised tip opening. The model checks
  the selected contact at its own X and R. Travel retains 0.500 in margins.
  Simulated finger positions replace the wide spacing in the saved pose.

  Tool angles and heights follow the project catalog. Body widths, necks,
  tip shapes and V shoulders are approximations. The replay shows
  web and flange holes but the clearance model treats them as filled.
  It does not predict hole distortion. The nominal 2.362 in die and
  0.250 in holder still locate the table relative to the four-way die.
  D5 has conflicting catalog values. The sheet uses 1.024 in. Only a
  single centered station is modeled. There is no forming force solver,
  deformation or springback calibration, machine control, automatic
  release or safety certification.

BOX-01 DEMONSTRATION    /    11 DEC 2026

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

CURRENT TONNAGE REVIEW    /    17 DEC 2026

documents/Titan25T_Tonnage_Review.pdf
  Shop limits for Modeling, stage 2 (Analyze the bends).
  At 0.375 in or thicker in either nominal or reviewed stock, limit
  every material to 20 tons total and 10 tons per ram. Apply the 20%
  reduction once to the applicable bend length. The 3/8 and 1/2 in
  mild steel caps are 12 and 7.2 in. Always check the full calculated
  load. A chart entry alone cannot qualify a setup.

Titan25T_Part_Review.html
  The calculator and imported part use the longest bend to select the
  predicted radius for the K-factor estimate. Air bending estimates
  follow https://sheetmetal.me/formulas-and-functions/k-factor/
  For radii up to 1x thickness, over 1x through 3x, and over 3x, the
  factors are 0.380, 0.430, 0.500 for steel and 0.400, 0.450, 0.500
  for stainless. The actual STEP radii remain in the bend allowances.
  If the tooling radius is unavailable, 0.410 is an assumption.

  Select "Use a measured K-factor" to save a value from 0.001 to 0.500
  with up to three decimal places for that grade, thickness, punch and
  die face. This browser retains the measurement across checklist resets.
  A STEP with assumed material or mixed tooling uses the estimate.
  Check the K-factor in Fusion against Machine setup before cutting.

  The planner reads STEP material
  designations, descriptive Material labels and Fusion's linked
  material name. Steel, AISI 1018, Cold Drawn uses the mild steel limits
  and a typical ultimate tensile strength of 440 MPa (63.82 ksi) from
  MatWeb M1018A. Explicit unsupported or mixed materials have no load
  estimate. Unlabeled files default to cold-rolled mild steel (CRS A1008,
  60 ksi). Nominal thickness follows model thickness. Check these
  assumptions against the stock.

  Mild steel uses the steel bend length table on page 2 of Langmuir's
  Tooling Purchasing Guide. For planning, use the thicker of nominal and
  modeled stock and round up to the next listed thickness, starting at
  20 gauge. Use the listed four-way face or a wider face where available.
  The guide gives no pairing above 3/8 in for the dies in inventory.
  Other materials retain the general eight-times-thickness guideline.
  https://forum.langmuirsystems.com/uploads/short-url/r2NRguJYinDGEbQoZOEd25KrGQC.pdf
  Gauge equivalents follow https://sheetmetal.me/air-bend-force-chart/

  Keep the lower of the die and machine length limits, applying the
  heavy-stock reduction once. Then check physical coverage and estimated
  loads. For 1/4 in mild steel the machine caps D1D at 19 in and the
  single D2 section spans 4 in. Acute bends can use the 35 degree P1
  punch and D2 die if their angles allow the modeled overbend.
  For 3/8 in the reduced D1D length is
  6.24 in before the load check. On steel over 1/4 in the planner also
  considers P1 if P2 cannot handle the estimated load per foot.

  The estimated load uses the 90° air-bend formula from the BOX-01 CRS
  draft. In inches and short tons it is 575 × thickness² ÷ die opening
  × (tensile ksi ÷ 60) × engaged length ÷ 12. For other angles it still
  represents a 90° bend. Peak load is the largest individual estimate.
  The starting punch limits are Langmuir estimates. The sheet has no
  measured BendControl readings or documented die and holder ratings.
  https://forum.langmuirsystems.com/t/tooling-information/44189/2

tests/Titan25T_Tonnage.test.cjs
tests/Titan25T_Motion.test.cjs
  Run from the project root with node --test tests/*.test.cjs
  This includes the motion, playback, STEP, sheet and load regression tests.

ORIGINAL DOCUMENT INDEX    /    ORIGINAL PACKAGE PATHS

CURRENT DOCUMENTS

Titan25T_Part_Review.html
  Open Modeling for Fusion, bend analysis, the shop pack, plasma CAM
  and Programming the Titan25T. In stage 5, name the program, confirm
  homing and references once and save a distinct bend with its own
  X, R and jog speed for every position. Add the bends in plan order.
  Check and save the program, then select its first bend and mode.
  The guide stops before motion. Stage 5 checks clear on a new
  analysis or reload.
  Reset checklist clears progress and returns to Create the model.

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

archive/Fusion_Sheet_Metal_Project_Reference.pdf
archive/Fusion_Sheet_Metal.pdf
  Historical guides. Use the planner for the current procedure.

Earlier_Documents/Titan_Machine_Section_Review.png
Earlier_Documents/Titan_Machine_Updated_Model_Review.png
  Reviews of earlier machine models. Some dimensions have since changed;
  use machine(3).step and the current travel diagram for current geometry.

The eleven project files are copied unchanged. This index was added to
identify the current documents and distinguish the earlier references.
