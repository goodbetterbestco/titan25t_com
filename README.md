# Titan 25T Sheet Metal Bend Planner

Open [Titan25T_Part_Review.html](Titan25T_Part_Review.html) in a browser.
Follow **Create the model** or go directly to **Analyze the bends** to
drop in a folded STEP file. Select **Analyze Bends** after validation.
Change the source file and reopen it to revise the part. All processing
runs locally in the browser.

Fusion can split a channel's end profile into separate faces at each
bend. The importer joins adjacent faces in the same plane and checks
that the two ends match. For cold-drawn 1018, assign **Steel, AISI 1018,
Cold Drawn** as the **Physical Material** of the root component (the
part name at the top of the Fusion Browser). Check that the body uses
the same material before exporting.
The importer ignores appearance names and withholds load estimates for
unsupported material labels.

Angles, channels and Z sections support round through-holes on the base
and flanges. Each hole must be perpendicular to its panel and clear of
the bends and edges. The drawings and animation show the holes. The
interference check treats them as filled.

**Hole distortion risk** flags pre-cut holes in amber on the bend diagram.
For each bend, the planner measures from the nearest edge of each hole
to the start of the bend curve along the straight panel. The shop target
is 75% of the selected die opening. A yellow **WARNING** shows how much
farther each affected hole would need to move to reach that target.
Check the proposed locations against the other holes and panel edges.
The warning leaves fit results and both Generate stages unchanged.

**Inside bend radius** compares the STEP radius for each bend with the
selected tooling’s predicted radius. An exact match needs no action.
A difference of up to and including 10% of the prediction in either
direction adds a yellow **WARNING**. The cutting checklist repeats the
warning before flat pattern creation. A larger difference marks that
bend **FAIL** and locks both Generate stages. Revise the model in Fusion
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
The flat pattern, gauge positions, shop pack and cutting checklist all use
that rule. Without a supported tooling radius, the planner labels the
existing 0.410 fallback **Assumed**. Verify it before cutting.

The 50 mm four-way opening qualifies for ¼″ stock. The planner uses its
actual catalog opening for the load estimate. The press, punch, available
tool lengths and shop limits can still rule out a bend.

**Analyze the bends** lists bends and removals.
**Generate bending instructions** shows a Titan 25T sketch, the calculated
flat pattern, **Machine setup** and the action list. Select either drawing
to enlarge it. The filename is followed by the
material and thickness. Machine setup lists the program name (the STEP
filename without its extension), material, reference edge stop, backgauge
jog speed source, bend count, K-factor and estimated peak load. The material
comes from the STEP or the marked fallback. The planner does not read
BendControl's material library or assign a jog speed.
The first action, **T1**, names the punch, die and any holders and identifies
the upward-facing V on a four-way die. **T2**, **T3** and later rows show
what to change before the next bend. Shading alternates by row.
Read the punch and die sections in the front views from the operator’s left.
The sketch on the right shows the tools from the machine’s right end.
It shows all four grooves on a four-way die with the selected V facing up.

The planner assumes a powered machine with the rams and backgauge homed.
G54 X is zero when the selected finger stop is on the die centerline.
The current model uses the lower edge. Its X target is the distance from
the free edge to the bend line, with no additional offset between stops.

**F1** gives the left and right finger positions, projection E and gauge
settings X and R for the first bend. **F2**, **F3** and later
steps appear only when the settings change. Arrows point from the solid
gray fingers to their dashed targets. Each gray finger has a line across
it marking the upper stop and a pointed tip marking the lower stop.
The solid line is the die. Each finger can appear near or far from the die,
at the center or out to its side. F1 sets up the first change in each
direction independently. With no later moves, both fingers start wide at
the rear and finish together near the die. Use the written settings for
distances. Travel is shown separately from the X and R targets.
In the animation the fingers start grey and turn teal during movement.
The initial approach is illustrative because the starting position is unknown.

Each modeled bend has a matching removal row with its own fit result.
**R1** follows **B1** even if the sequence starts with another
bend. If the part would hit the punch on withdrawal, the planner checks
for room to slide past either end and shows the direction in the removal row.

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

- **Compensation** starts at 0.0° (no extra correction). The simulation
  assumes 0.8° of recovery. BendControl stores material springback separately
  from a measured underbend (UB) or overbend (OB) on a bend. The planner
  does not read or change the controller's settings.
- **Punch clearance** is a proposed 0.250″ above the sheet. At insertion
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
2. **Analyze the bends** — On page 1, export the folded model from Fusion
   and open the STEP below the checklist. **Analyze Bends** becomes available
   when the file passes the import checks. On page 2, review the material,
   bend locations, animation, estimated loads, inside radii and modeled fit. If an action
   fails, correct the model in Fusion and return to **STEP file** to
   replace the file and repeat the analysis. When all actions pass, both
   Generate stages unlock. Select **Generate bending instructions** to open
   the shop pack.
3. **Generate bending instructions** — Print the shop pack for the same
   STEP. The first top view shows the blank aligned for the first bend,
   with the gauge at the top. Later views show how to turn or flip the
   part between bends. The pack includes the calculated layout, machine
   setup and an action list with before and after views.
4. **Generate cutting instructions** — Create the flat pattern in Fusion
   Design after checking the radius and K-factor. In Manufacture, simulate
   the plasma toolpaths and post the CrossFire PRO G-code to Downloads.

The export checkmarks
track progress and are optional. Replacing a file on the upload page clears
the previous analysis.

Your browser saves one checklist and its calculator entries per site.
**Reset checklist** clears both and returns to the first stage. The loaded STEP
and saved K-factor measurements are retained.
Removing or replacing the STEP locks both
Generate stages until the current part passes. Reloading clears the STEP
file and returns either Generate stage to the upload page.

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
