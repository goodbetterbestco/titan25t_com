# Titan 25T bend sheet

Open [Titan25T_Part_Review.html](Titan25T_Part_Review.html) in a browser.
Drop in a STEP file, choose one from disk or select an example. The sheet
automatically shows the flat pattern, starting setup and a fixed bend order.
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

For mild steel, the planner checks the die and bend length against
[Langmuir's tooling guide, page 2](https://forum.langmuirsystems.com/uploads/short-url/r2NRguJYinDGEbQoZOEd25KrGQC.pdf#page=2).
The 50 mm four-way opening qualifies for ¼″ stock. The planner uses its
actual catalog opening for the load estimate. The press, punch, available
tool lengths and shop limits can still rule out a bend.

On the bend sheet and in the shop pack, **T1** lists the initial punch,
die and any holders. **T2**, **T3** and later rows show what to change
before the next bend. Tooling numbers follow the order of use.

**F1** gives the left and right finger positions, projection E and gauge
settings X and R for the first bend. **F2**, **F3** and later
steps appear only when the settings change. The sketch looks down on the
die with the rear of the machine at the top. Dashed outlines show the
previous position. The animation highlights moving fingers in teal.
The initial approach is illustrative because the starting position is unknown.

Each modeled bend has a matching removal row with its own fit result.
**R1** follows **B1** even if the sequence starts with another
bend. If the part would hit the punch on withdrawal, the planner checks
for room to slide past either end and shows the direction in the removal row.

Click **Bend locations** to enlarge the diagram or **Bend animation**
to enlarge the replay. Press Escape, click × or click outside to close
either viewer. The animation keeps its position and camera angle.

Select a finger move, bend or removal to jump to that action. Play runs one
second per finger move and five seconds per bend, including removal.
Pause, scrub the timeline or drag the view
to inspect the motion. Double-click the enlarged view to reset the camera.
Print sheet keeps the orientation and before/after drawings. Only
**Machine limits by stock thickness** expands and collapses.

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

Each pass or failure describes modeled fit. The sheet assumes cold-rolled
mild steel when a file has no material label. Loads are estimates and the
sheet does not authorize machine operation. See [README.txt](README.txt)
for model assumptions, limitations and the document index.

## Modeling

Open **Modeling** or follow `#modeling` for the interactive Fusion workflow.
Each checkbox covers one action. Numbering restarts at 1 in every section.

1. **Create the model** — Assign the physical material to the part in Fusion.
   Enter the same material name and the measured thickness under **Info**
   in the sheet metal rule. Include all holes, slots and
   cutouts in the design. Use **Unfold** and **Refold** for cuts across bends.
2. **Analyze the bends** — On page 1, export the folded model from Fusion
   and open the STEP below the checklist. **Analyze Bends** becomes available
   when the file passes the import checks. On page 2, review the material,
   bend locations, animation, estimated loads and modeled fit. If an action
   fails, correct the model in Fusion and return to **STEP file** to
   replace the file and repeat the analysis. When all actions pass, both
   Generate stages unlock. Select **Generate bending instructions** to open
   the shop pack.
3. **Generate bending instructions** — Print the shop pack for the same
   STEP. The first top view shows the blank aligned for the first bend,
   with the gauge at the top. Later views show how to turn or flip the
   part between bends. The pack includes the calculated layout, starting
   setup, setup changes and before/after views.
4. **Generate cutting instructions** — Create the flat pattern in Fusion
   Design after checking the radius and K-factor. In Manufacture, simulate
   the plasma toolpaths and post the CrossFire PRO G-code to Downloads.

Modeling shares the current STEP with **Bend sheet**. The export checkmarks
track progress and are optional. Replacing a file on the upload page clears
the previous analysis. Example parts stay in **Bend sheet**.

Your browser saves one checklist per site. **Reset checklist** clears the
checkmarks and returns to the first stage. The loaded STEP stays open.
Switching tabs pauses playback. Closing or replacing the STEP locks both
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
