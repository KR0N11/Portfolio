# Portfolio (pingchunlui.ca)

My personal site: "pingdrop", a vending machine by a road through rice
fields, drawn live with three.js. Every can is a project, a job or a pastime.
Next.js 16 static export (`output: "export"`, `trailingSlash: true`),
React 19, CSS modules, three.js (no react-three-fiber). GitHub Pages deploys
it through `.github/workflows/nextjs.yml`. A push to `main` goes live right
away, so every push is a release.

## Commands
```bash
npm ci
npm run dev       # http://localhost:3000
npm run build     # static export to out/ (the same build CI runs)
```
There are no tests and no lint script. The check before every commit is:
`npm run build` finishes with no errors, and the changed page works in
`npm run dev` at desktop width and at 390px.

## Layout
- `app/page.tsx` the only real page: gathers photos from `public/profile/`
  at build time and renders `components/vend/Pingdrop.tsx`.
- `app/road/`, `app/works/`, `app/profile/` are the old site's addresses.
  Each is a tiny page that forwards to `/` (profile goes to `/#/p/operator`),
  because a static host can't send a real redirect. `components/Moved.tsx`.
- `components/vend/`, read in this order:
  - `Pingdrop.tsx` the page: canvas, name plate, the taped price-list menu,
    the label panel (an opened can), sound button, hash routing `#/p/<slug>`.
    Falls back to the plain list when there is no WebGL.
  - `engine.ts` renderer, lights, camera, frame loop, picking.
  - `director.ts` the camera: opener (a gust from the clouds to the machine),
    front, buying a can (drop, flap, hold it up, tab), reading, putting it back.
  - `daylight.ts` five looks picked from the visitor's clock
    (morning, day, golden, dusk, night). `?t=night` forces one.
  - `machine.ts` the machine and its cans; `labels.ts` draws every can label
    on a canvas; `items.ts` which can is which.
  - `world.ts` ground, road, poles, trees, clouds, props; `puff.ts` the
    painted tree/cloud shader; `ink.ts` the outline pass drawn over the
    finished frame; `rice.ts` the rice and weed tufts; `grass.ts`, `sky.ts`,
    `toon.ts`, `bake.ts`
    (merges static meshes so they cost a few draw calls).
  - `sound.ts` all sound is synthesised (no files): cicadas, higurashi at
    dusk, frogs at night, the clunk and the fizz. Off until clicked.
  - `palette.ts` every colour, from the art bible.
- `?op=3.9` holds the opener at that second (for screenshots).
- `lib/content.ts` holds all site copy. Change words there, not in pages.
- `public/clips/<slug>/` project recordings, `public/profile/` photos.
- Icons (`app/icon.png`, `apple-icon.png`, `favicon.ico`) are the machine's
  front drawn on a 32 grid; `public/og-pingdrop.jpg` is a frame of the scene.

## How a change gets made
One change = one branch in its own worktree, merged into `main` with a
merge commit. The history should read as a list of features.

```bash
git worktree add ../Portfolio-<slug> -b feature/<slug> main
# work, build and commit inside ../Portfolio-<slug>
git switch main
git merge --no-ff feature/<slug>
git worktree remove ../Portfolio-<slug>
```

- Prefixes: `feature/` something new, `fix/` something broken, `design/` a
  review round, `chore/` setup, `ci/` the workflow.
- Commit message: what changed for a visitor, in one line.
  Example: `Gate: the knight yanks the sword straight up, nothing rotates`.
- Merge message:
  ```
  Merge feature/<slug>: <one line>

  Goal: what it should do.
  Changed course: what was tried and dropped, and why. (if any)
  Checked: what was actually run or opened.
  Not checked: what wasn't. (if any)
  ```
  Only write `Checked:` for something that was really run. No made-up numbers.

## Design rules
These come from versions I rejected.
- Rural Japan, late July, 2006. Light and clean, not anime, not lofi
  wallpaper. Match the reference photos' colours: cyan sky, white
  cumulonimbus, bright rice green. Shadows are cool blue, never black and
  never lilac.
- It must read as a drawing, not a 3D render ("drawing vibe like art not the
  3D ai bullshit"). Flat paint in two or three tones, ink lines on man-made
  things, foliage and clouds as painted shapes with no outline.
- Art must look hand-made. Failures so far: global dither (screen door), mode
  filters (camouflage), glow, gold gradients, template layouts, serif
  monogram icons, clouds as stacked shaded balls, ink that traces depth noise
  on the ground. Light at night is a soft pool on the ground, no bloom or
  halo in the air.
- No real brands, no scenes copied from a specific anime or game.
- Fonts: M PLUS Rounded 1c (700/800) for anything printed on the machine
  and the menus; IBM Plex Sans for paragraphs.
- Before showing me any visual change, even a favicon, run two independent
  reviews: one for design quality, one for "does this look generic or
  AI-made?" Give the reviewers my past reactions word for word. Fix and repeat
  until both score at least 8.5/10 (aim for 9).

## Content rules
- No resume link anywhere on the site.
- No timeline or dates on the profile.
- Tagline is "Software developer". Don't put CS or Concordia in it.

## Deploy
- Ask before every push to `main`.
- Don't add `static_site_generator: next` back to the configure-pages step.
  It rewrites next.config, drops `trailingSlash`, and every subpage 404s.
- When you replace an image that browsers may have cached, give it a new file
  name (that's why the share image is `og-pingdrop.jpg`).
- After a deploy, check that `/`, `/road/`, `/profile/` and `/works/` all
  return 200 (the last three forward to `/`) on https://pingchunlui.ca.

## Git
- Commit author: `Ping <129549223+KR0N11@users.noreply.github.com>`.
- No Claude co-author trailer or attribution on commits or PRs
  (`.claude/settings.json` turns it off).
