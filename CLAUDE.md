# jrzgames.com

James Zacour's games site. Plain static HTML, CSS and JS: no framework, no build step. Set up the same way as mrzacour.com (`D:\claude\mrzacour`).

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
  index.html   Front page (placeholder for now)
```

## Conventions

- Canadian spelling in visible text (colour, practise as a verb).
- Commit messages: short and plain-English.
