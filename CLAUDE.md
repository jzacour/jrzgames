# jrzgames.com

James Zacour's games site. Plain static HTML, CSS and JS: no framework, no build step. Set up the same way as mrzacour.com (`D:\claude\mrzacour`).

**Adding or updating games:** use the `update-site` skill (`D:\claude\.claude\skills\update-site`) and the helper `node D:\claude\site-tools\site.mjs`. `artifacts.json` in this repo maps every game file to its artifact slug and home-button side. The helper's `add` command keeps it current.

## How it's hosted

- Code: GitHub, `jzacour/jrzgames`, branch `main`.
- Hosting: a Cloudflare Worker named `jrzgames` that serves the `public/` folder as static assets (see `wrangler.jsonc`). Custom domains: `jrzgames.com` and `www.jrzgames.com`.
- **Pushing to `main` deploys automatically** (Cloudflare Workers Builds, connected to the GitHub repo), usually within a minute. `npm run deploy` exists for manual deploys but normally isn't used.
- Pull first (`git pull`) before making changes. The site may be edited from more than one computer.

## Local preview

```
npm install
npm run dev -- --port 8788    # http://localhost:8788 (8787 is used by mrzacour)
```

## Layout

```
public/
  index.html   Front page: one card per game, in four sections (Puzzles & Words, Arcade, Cards & Dice, Strategy & Board)
  jrz.svg      The logo (gradient square with a die), also the favicon
  jrzhome.js   Adds the corner home button and favicon to each game page
  games/       One self-contained HTML file per game (kebab-case names)
```

The front page is the only index. Each game gets a card in the right section of `public/index.html`, and the count in that section's heading is updated.

## Where the games come from

James builds the games in four claude.ai projects: Games – Puzzles & Words, Games – Arcade, Games – Cards & Dice and Games – Board. Math games live in "Math – Games" and go on mrzacour.com instead, not here.

- Most are published artifacts: save with the Artifact tool (`action: read`, `path: "index.html"`).
- Yahtzee, Go, Gomoku, Othello and Connect 4 are files inside their chats, not artifacts. They were downloaded from the chats in the browser.
- Each game file gets `<script src="/jrzhome.js"></script>` just before `</body>`. Use `data-pos="left"` if bottom-right covers controls (Backgammon uses this), or `data-pos="mid-left"` if both bottom corners are taken (Meridian; set `"pos"` in `artifacts.json`).
- Check for `window.claude` before adding a game. Sudoku uses it only for optional download buttons, which hide themselves outside Claude.
- Site copies don't update when the artifact changes. To update one, re-download it and re-add the `jrzhome.js` line.
- Not added on purpose: both Petal Power games (James chose Flower Power instead), Chess Embed Code (a helper).

## Conventions

- Canadian spelling in visible text (colour, practise as a verb).
- Commit messages: short and plain-English.
