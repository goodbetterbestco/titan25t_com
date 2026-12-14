# Titan 25T part review

Use [titan25t.com](https://titan25t.com) or open
[Titan25T_Part_Review.html](Titan25T_Part_Review.html) directly in a browser.
The planner opens empty. Drop in a STEP file, choose one from disk, or
select an example. The planner fills in editable starting values and uses
cold-rolled mild steel when the file has no material label. Only **Machine
limits by stock thickness** expands and collapses.

STEP processing, motion studies and file exports run locally in the browser.
See [README.txt](README.txt) for the planner instructions and document index.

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
dry-run both Worker configurations. The build publishes just the planner as
`index.html` and Cloudflare's `_headers` rules. The archived studies, machine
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
served HTML with the commit byte for byte and check a project document is
unavailable. Run them locally from the deployed revision with
`node --env-file=.env.local scripts/smoke.mjs staging` or
`node scripts/smoke.mjs production`.
