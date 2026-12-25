# Titan 25T Sheet Metal Bend Planner

Open [Titan25T_Part_Review.html](Titan25T_Part_Review.html) in a browser.
Follow **Create the model** or go directly to **Analyze the bends** to
upload a STEP file. After validation, select **Generate cutting instructions**
for a flat sheet or **Analyze Bends** for a folded model.
Change the source file and reopen it to revise the part. All processing
runs locally in the browser.

For a flat sheet, export one solid of uniform thickness with matching
parallel faces. The outline and through cuts can use straight lines and
circular arcs, including round holes and slots. Select **Analyze the bends**
or **Generate bending instructions** in the sidebar to see
the flat outline, thickness, opening counts and hole checks. Both views
show **0 bends**. The shop pack prints without machine setup or bend rows.

Fusion can split a channel's end profile into separate faces at each
bend. The importer joins adjacent faces in the same plane and checks
that the two ends match. For cold-drawn 1018, assign **Steel, AISI 1018,
Cold Drawn** as the **Physical Material** of the root component (the
part name at the top of the Fusion Browser). Check that the body uses
the same material before exporting.
The importer ignores appearance names and withholds load estimates for
unsupported material labels.

Angles, channels and Z sections support round through-holes on the base
and flanges. Slots and custom reliefs remain unsupported on these parts.
Each hole must be perpendicular to its panel and clear of
the bends and edges. The drawings and animation show the holes. The
interference check treats them as filled.

**Features** lists each hole by its drawing ID, panel and diameter between
the diagrams and the action list. Each row combines plasma and bend
clearance checks in one result. A missing die opening gives **FAIL**
because the planner cannot check clearance. Either advisory gives
**WARNING**. Holes that clear both checks show **PASS**.

**Hole distortion risk** flags pre-cut holes in amber on the bend diagram.
For each bend, the planner measures from the nearest edge of each hole
to the start of the bend curve along the straight panel. The shop target
is 75% of the selected die opening. A yellow **WARNING** shows how much
farther each affected hole would need to move to reach that target.
For a base hole too close to both bends, the row lists both shortfalls.
Check the proposed locations against the other holes and panel edges.
The warning leaves fit results and access to the remaining stages unchanged.

**Inside bend radius** compares the STEP radius for each bend with the
selected tooling’s predicted radius. An exact match needs no action.
A difference of up to and including 10% of the prediction in either
direction adds a yellow **WARNING**. The cutting checklist repeats the
warning before flat pattern creation. A larger difference marks that
bend **FAIL** and locks the remaining stages. Revise the model in Fusion
and analyze the updated STEP. The planner keeps the original geometry
for the flat pattern and motion checks. Confirm the actual radius for
the stock and tooling against the drawing tolerance.

For mild steel, the planner checks the die and bend length against
[Langmuir's tooling guide, page 2](https://forum.langmuirsystems.com/uploads/short-url/r2NRguJYinDGEbQoZOEd25KrGQC.pdf#page=2).
The same table supplies the nominal steel radius for each V opening.
For stainless steel, the planner uses 21% of the opening, the midpoint
of [Langmuir’s 20–22% estimate](https://www.langmuirsystems.com/pages/titan25t-assembly).
For 6061-T6, the planner requests verification without estimating a radius.

**K-factor** affects bend allowance in the flat pattern. The calculator
uses the predicted inside radius divided by the measured thickness and the
[SheetMetal.Me air-bending chart](https://sheetmetal.me/formulas-and-functions/k-factor/).
At the 1× and 3× boundaries it uses the lower radius range. For 0.250″ 1018
steel with a predicted radius of 0.328″, the estimate is **0.430**.

Select **Use a measured K-factor** to save a value for the displayed grade,
thickness, punch and die face in this browser. **Edit measured K-factor** lets
you replace or remove it. A saved measurement takes priority only when the
STEP identifies the material and all bends use the matching setup. Changing
a measurement for the loaded part requires a new analysis of the same STEP.

Analysis chooses one K-factor for the sheet metal rule using the longest
bend. It uses the actual STEP radii for the individual bend allowances.
The flat pattern, gauge positions and shop pack all use that rule.
Without a supported tooling radius, the planner labels the
existing 0.410 fallback **Assumed**. Verify it before cutting.

For ¼″ mild steel the planner checks the 50 mm four-way opening and,
for acute bends, the 35° heavy-duty punch and matching 2″ acute die.
The available 4″ acute die must cover the entire bend. The planner uses
the catalog opening for the load estimate and checks room for overbend.
Verify the actual load and compensated stroke in BendControl.

**Analyze the bends** lists bends and removals.
**Generate bending instructions** shows a Titan 25T sketch, the calculated
flat pattern, **Machine setup** and the action list. Select either drawing
to enlarge it. The header shows the filename, material and thickness.
Machine setup lists the reference edge stop, bend count, K-factor and
estimated peak load. The material comes from the STEP or the marked
fallback. The planner does not read BendControl's material library.
The first action, **T1**, names the punch, die and any holders and identifies
the upward-facing V on a four-way die. **T2**, **T3** and later rows show
what to change before the next bend. Shading alternates by row.
Read the punch and die sections in the front views from the operator’s left.
The sketch on the right shows the tools from the machine’s right end.
It shows all four grooves on a four-way die with the selected V facing up.

The planner assumes the rams and backgauge are homed. Use the stop shown
in **Machine setup**. If the reference changes, each B row names its stop.
Check G54 X zero at the die centerline for the selected stop. The upper
stop sits 1″ behind the lower tip. Its calibrated reference accounts for
that offset, so enter the X distance shown for the bend. R zero places
the finger's support shelf level with the installed die top.

- **Lower edge** uses the pointed tips at **R 0.500″** for ¼″ stock
  and **R 0.395″** for other thicknesses.
- **Upper edge** supports the blank on the shelf at **R 0.000″**.
  The planner considers this stop when the lower setting exceeds R travel
  or the lower tip cannot reach the required X. The shelf must clear the die.

The planner reserves 0.500″ at both ends of X and R travel. Finger bodies
can extend past the sides of the part. Both lower tips or part of each
upper face must contact the edge. The full fingers still count for collision
and spacing checks. Verify both contacts and the selected reference against
the installed die before use. See Langmuir's
[backgauge calibration guide](https://forum.langmuirsystems.com/uploads/short-url/x3WNsPHrq71vaaYplmuTpNwXWbh.pdf).

**F1** gives the left and right carrier positions and projection E.
**F2**, **F3** and later steps appear only for manual changes to these
settings. Arrows point from the solid
gray fingers to their dashed targets. Each gray finger has a line across
it marking the upper stop and a pointed tip marking the lower stop.
The solid line is the die. Each finger can appear near or far from the die,
at the center or out to its side. F1 sets up the first change in each
direction independently. With no later moves, both fingers start wide at
the rear and finish together near the die. Use the written settings for
distances.

Each **B** row includes the absolute **X**, **R** and **Jog speed** for
that bend. Enter them in BendControl after opening the new bend and
enabling its backgauge move. The shop jog speed is **50 IPM**. The
revision 7 enclosure bracket uses one manual setup and two moves.

| Bend | X | R | Jog speed |
| --- | ---: | ---: | ---: |
| B1 | 3.265″ | 0.500″ | 50 IPM |
| B2 | 5.015″ | 0.500″ | 50 IPM |

In the animation the fingers start grey and turn teal during movement.
The initial approach is illustrative because the starting position is unknown.

Each modeled bend has a matching removal row with its own fit result.
**R1** follows **B1** even if the sequence starts with another
bend. If the part would hit the punch on withdrawal, the planner checks
for room to slide past either end and shows the direction in the removal row.
For a tall single bend it can also check a slide past the tooling with the
part upright, followed by lowering the part beside the die and pulling it
forward. If the rear flange must tilt down, the row shows the modeled angle.

Click **Bend locations** to enlarge the diagram or **Bend animation**
to enlarge the replay. Press Escape, click × or click outside to close
either viewer. The animation keeps its position and camera angle.

Select a bend or removal to jump to that action. Play runs one
second per finger move and five seconds per bend, including removal.
Pause, scrub the timeline or drag the view
to inspect the motion. Double-click the enlarged view to reset the camera.

**Print shop pack** uses five action rows per landscape Letter page.
Each tooling or finger adjustment stays with its bend. Unused rows are
blank. The machine sketch, flat pattern and setup repeat on each printed page.
In a bend row, the instructions on the left identify which side faces up.
Read the top views from left to right, starting with the initial blank in
the left position. The angled views show the part before and after bending.
All top views use one scale and all angled views use another.

### BendControl values

Each B row repeats the included angle, angle compensation, starting punch
clearance, additional retract, sheet thickness, bend width and top side.
Thickness comes from the STEP. Bend width is the length of the active bend.
Verify the actual stock and installed tooling before using the values.

- **Compensation** is **3.0°** with **Direction** set to **UNDERBENT** only
  for 0.250″ stock labeled **Steel, AISI 1018, Cold Drawn** in the STEP.
  All other stock, including assumed grades, starts at 0.0°. Enter the
  desired included angle as drawn. This shop correction is separate from
  BendControl's material springback and the simulation's 0.8° recovery.
  Check the compensated stroke and tool clearance on the controller.
- **Punch clearance** normally starts at 0.250″ above the sheet. For the
  35° heavy-duty punch and 2″ acute die the planner tries 0.080″ when
  the usual clearance exceeds the modeled opening. At insertion
  the modeled distance from die top to punch tip is thickness plus clearance.
  A fit check cannot establish whether the opening prevents finger access.
- **Additional retract** is the extra upward travel from that starting position.
  The planner checks each removal from zero extra travel, including eligible
  side exits. It rechecks ram travel and removal at the selected thousandth
  of an inch. A failed removal blocks the pack even at maximum opening.

The measured opening from the installed four-way die shoulder to the
fully raised ram is **5.636″**. With the 3.744″ gooseneck punch, the
maximum modeled tip opening is 1.892″. The nominal 2.612″ die and holder
height locates the table. Other die setups still use the saved CAD ram
position. The shop's 0.250″ structural margin is independent of the
punch clearance. See the [Langmuir tooling guide](https://forum.langmuirsystems.com/uploads/short-url/xCM4ZppUYL8BDgxrrEQxNvO3BYb.pdf)
and [BendControl guide](https://www.langmuirsystems.com/pages/titan25t-assembly).

### Reading fit results

In **Bend locations**, A marks the base. B, C, D and E mark the flanges
at B1, B2, B3 and B4, even if the planner starts with a different bend.
Side 1 and Side 2 identify opposite surfaces of the sheet. A failed action
suggests a design change. For fit failures, the planner shows amounts only
after checking the edits together on a copy of the part. The amounts describe
one modeled solution. Larger changes may introduce new conflicts. Apply
each edit once in Fusion and analyze the new export.

The shop requires at least **0.25″ between the part and machine structure**
throughout the modeled motion, including turns and removal. Yellow marks
insufficient clearance in the replay. Red marks an actual overlap in the
model. The punch, die and backgauge fingers retain their own contact checks.

Analysis checks modeled fit and inside radius. The sheet assumes cold-rolled
mild steel when a file has no material label. Loads are estimates and the
sheet does not authorize machine operation. See [README.txt](README.txt)
for model assumptions, limitations and the document index.

## Modeling

Each checkbox covers one action. Numbering restarts at 1 in every section.

1. **Create the model** — Assign the physical material to the part in Fusion.
   Enter the same material name and the measured thickness under **Info**
   in the sheet metal rule. After step 10, use the **Sheet metal rule calculator**
   with that material, thickness and the longest bend line on your drawing.
   Step 12 shows the inside radius and step 14 shows the K-factor to enter in Fusion.
   The suggested punch and die are preliminary. Stage 2 checks the actual
   STEP independently. Include all holes, slots and
   cutouts in the design. Use **Unfold** and **Refold** for cuts across bends.
2. **Analyze the bends** — Export the model from Fusion and open the STEP
   below the checklist. For a valid flat sheet, select **Generate cutting
   instructions** to go directly to stage 4.
   Select **← STEP file** there to return to the upload page.
   For a folded model, select **Analyze Bends** after validation.
   On page 2, review the material, bend locations, animation, hole checks,
   estimated loads, inside radii and modeled fit. If an action fails,
   correct the model in Fusion and return to **STEP file** to
   replace the file and repeat the analysis. When all actions pass, the
   remaining stages unlock. Select **Generate bending instructions** to open
   the shop pack.
3. **Generate bending instructions** — Print the shop pack for the current
   STEP. For a formed part, the first top view shows the blank aligned for the first bend,
   with the gauge at the top. Later views show how to turn or flip the
   part between bends. The pack includes the calculated layout, machine
   setup and an action list with before and after views.
4. **Generate cutting instructions** — For a flat sheet, start with
   **CAM Setup** in Fusion Manufacture and select the original flat body.
   For a formed part, first create the flat pattern in Fusion Design and
   use it in **CAM Setup**. Follow **Stock layout** for either part.
   Use **Speeds & feeds** to create the tool preset. Follow **CAM programming**
   to select it in **2D Profile**, then **Simulate operation** and
   **Post-process the G-code**. This assumes the FireControl post and
   output folder are already configured.
5. **Programming the Titan25T** — Name the program in BendControl and
   confirm homing and both work zeros in one step. Create a separate saved
   bend for each planned position, using the STEP filename and bend ID.
   Each record includes its absolute X/R move before that bend, even when
   the position repeats. Check the controller's tooling and material entries,
   jog speed, loads, travel and warnings. Add the bends in the displayed
   order, save the program and select the first bend and nonrepeating mode.
   The checklist stops before starting motion. It does not communicate
   with the machine.

The guide highlights calculated values and their units in teal, including
the radius, K-factor and gauge positions. Cutting instructions use the same
highlight for the stock grade, tool, preset name and cutting settings. The export
checkmarks track progress and are optional. Replacing a file on the upload page clears
the previous analysis.

Your browser saves one checklist and its calculator entries per site.
**Reset checklist** clears both and returns to the first stage. The loaded STEP
and saved K-factor measurements are retained.
Removing or replacing the STEP clears the previous part and its program
immediately, even if the new file fails validation. A flat sheet unlocks
stages 3 and 4 and leaves Titan programming disabled. A folded model must
pass bend analysis. Reloading clears the STEP file and returns these
stages to the upload page. Programming checkmarks, including the reference
confirmation, last only for the current analysis.

### CrossFire PRO cutting presets

Under **Speeds & feeds**, the **Machine** and **Plasma cutter** menus show
the configured CrossFire PRO and Powermax45 XP. **Material** follows the
uploaded STEP grade. If the grade is missing, select **CRS · A1008** only
if it matches the sheet. For other stock, assign the correct material in
Fusion and analyze the revised STEP. The planner uses the STEP thickness.
In **Tool**, select the consumables installed on the Duramax machine torch.

Keep the exact physical grade in the preset name. Fusion uses
**Stock material association** to group presets by the stock material
in **Setup > Stock > Stock Material**. For 1018, for example, the setup
may show **Low-Carbon Steel**. If the matching entry is missing, leave
the association blank and choose the named preset in **2D Profile**.

- **428925 mechanized** uses adapter 428951. See
  [Hypertherm 811300MU, pp. 53–55](https://xnet.hypertherm.com/Xnet/library/download/?file=HYP254759#page=53).
- **428926 mechanized FineCut** uses the same adapter. See
  [811300MU, pp. 57–60](https://xnet.hypertherm.com/Xnet/library/download/?file=HYP254759#page=57).
- **220941 standard shielded nozzle** uses a 220817 shield, 220854 retaining
  cap, 220842 electrode and 220857 swirl ring. See
  [Hypertherm 809240, pp. 132–134](https://xnet.hypertherm.com/Xnet/library/download/?file=HYP172110#page=132).

The automatic choice follows a shop preference. Use 428926 for mild or
stainless steel thinner than ⅛″, and through 10 gauge when the smallest
round through-hole is under 1″. Otherwise use 428925, including for 6061-T6.
The 428926 adapter charts extend to 4 mm for manual selection. Only round
through-holes count toward tool selection and hole warnings. For a flat
sheet, check **Round holes** above **CAM Setup**. For a formed part, check
**Features** in **Analyze the bends**. A plasma warning appears for each
hole smaller than 1.5 times the sheet thickness.
This warning is independent of bend clearance and allows generation.
Verify these holes on scrap. See [Hypertherm’s guidance on hole quality](https://partners.hypertherm.com/resources/system-support/maintenance-and-use/cut-quality/hole-quality/).

Check **Tool** against the actual torch before cutting. A manual choice
persists for the same part and stock. Select the option marked
**(Recommended)** to restore automatic selection. Changing tool or stock clears preset and
subsequent checks. A geometry change clears the part-specific cutting
checks and re-evaluates the recommendation. A recommendation does not
establish availability. The [tooling inventory](documents/Titan_Tooling_Inventory.md)
tracks purchases separately from the web build.

The planner uses Best Quality values and separate [gauge scales](https://unipunch.com/support/charts/metal-gauges/)
for each steel. FineCut uses the high-speed chart unless either bounding
feed exceeds the [CrossFire PRO limit of 300 in/min](https://www.langmuirsystems.com/pages/crossfire-pro).
Then it uses the complete low-speed chart for both sizes. Exact matches use
the published inch or metric row. Between rows at the same current the app
interpolates feed, kerf and pierce time in inches, taking both heights
from the thicker row. Across a change in current the complete thicker row
provides a trial setting. Verify estimates on scrap. No extrapolation,
edge-start, over-speed or unknown-material presets are supplied.

The lead feeds default to the cutting feed. Kerf belongs to the Fusion tool.
Use separate tool copies for different kerfs. The two power entries record
the chart current for reference. Set the current and automatic pressure
on the Powermax. Enter the delay and, with IHS enabled, both heights in the
[FireControl v1.6 post](https://assets.langmuirsystems.com/firecontrol/posts/FireControl-v1.6.cps).
Verify actual arc transfer and piercing before motion on scrap. A zero
chart delay still requires checking [torch start time](https://www.langmuirsystems.com/pages/thc-guide)
at the table.

## Development

Use Node 22.19 or newer, Git and the authenticated GitHub CLI. Work on the
default branch, `titan25t_com_development`.

```sh
git switch titan25t_com_development
npm ci
npm run dev
```

`npm ci` installs the repository's Git hooks. Pre-commit tests and builds a
snapshot of the staged files. Run `npm run check` to test the current tree and
dry-run both Worker configurations. The build publishes only
`index.html` and Cloudflare’s `_headers` rules. Archived studies, machine
models, drawings and tests stay outside the site. There is no database or
server-side file storage.

## Release

| Git push target | Action | Host |
| --- | --- | --- |
| `titan25t_com_development` | Test and dry-run both Workers | None |
| `titan25t_com_staging` | Deploy `staging_titan25t_com_apex` | [staging.titan25t.com](https://staging.titan25t.com) behind Cloudflare Access |
| `titan25t_com_production` | Deploy `titan25t_com_apex` | [titan25t.com](https://titan25t.com) public |

Push one step at a time. Wait for the [Actions run](https://github.com/goodbetterbestco/titan25t_com/actions)
to succeed before promoting. Review the staged planner before production.
Each deployment requires a successful push run for the same commit on the
preceding branch. Pull requests run checks only. Never bypass the hooks.

```sh
git push origin titan25t_com_development
# After development passes
git push origin origin/titan25t_com_development:refs/heads/titan25t_com_staging
# After staging passes and the candidate is approved for production
git push origin origin/titan25t_com_staging:refs/heads/titan25t_com_production
```

The pre-push hook syncs only the deployment credentials to this repository's
GitHub Actions secrets. Shared `CF_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` come
from `~/Projects/_DevOps/.env.local`. Repo-local `.env.local` overrides shared
values and can supply the dedicated Titan staging service token pair
(`CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`). On a machine without the
pair, GitHub keeps its existing staging credentials. Keep both files untracked.

Porkbun holds the registration. Cloudflare hosts authoritative DNS and the
two Worker custom domains in [wrangler.apex.toml](wrangler.apex.toml).
Staging allows the owner's login and a dedicated CI service token.
The live checks expect an anonymous staging login redirect, compare the
served HTML with the commit byte for byte and verify that the retired PDF
and private project documents are unavailable. Run them locally
from the deployed revision with
`node --env-file=.env.local scripts/smoke.mjs staging` or
`node scripts/smoke.mjs production`.
