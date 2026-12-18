# testing-ground

Pages for testing OA.Works embeds, such as ShareYourPaper, outside OA.Works' own sites. Ghost Inspector tests open these pages to check the embed the way a library's website would use it.

The pages are generated with [Eleventy](https://www.11ty.dev/) from a few data files and hosted on Cloudflare Pages. Each product has a folder, and inside it a folder per environment, all built from the same list of pages:

```
/shareyourpaper/production/   the live embed, production API, deposits to the Zenodo sandbox (demo: true)
/shareyourpaper/staging/      the dev embed, staging API (every staging deposit goes to the sandbox)
/shareyourpaper/<branch>/     a branch or pull request being tested, when there is one
```

The site is at https://oaworks-testing-ground.pages.dev (the `oaworks-testing-ground` Cloudflare Pages project in the OA.Works account). Its home page lists every environment and page, with each page's config. Each environment's root, such as `/shareyourpaper/staging/`, lists that environment's pages; it doesn't load the embed, and tests never use it.

## How it fits together

| File | What it holds |
|---|---|
| `src/shareyourpaper/environments.yml` | Environments: where each loads `embed.js` from, which API it calls, and `demo` |
| `src/shareyourpaper/pages.yml` | Pages: each one's config options, owner and layout, and (rarely) an API address of its own |
| `src/_data/shareyourpaper.js` | Combines the two (every page × every environment) and checks them |
| `src/shareyourpaper/page.njk` | Writes each page |
| `src/_includes/layouts/` | Page layouts: `plain` (default), `library` (a university library's stylesheet) and `bootstrap` (a page that loads Bootstrap) |

Each page loads the embed like this, with `api`, `demo` and `config` filled in from the data files:

```html
<div id="shareyourpaper"></div>
<script src="https://dev.shareyourpaper.org/embed.js"></script>
<script>_oab = shareyourpaper({"api":"https://api.oaworks.dev","config":{"owner":"syp-staging-community@email.ghostinspector.com","community":"test-community-oab"}});</script>
```

### Owners

A page's owner is a Ghost Inspector inbox unique to its environment and page, `syp-<environment>-<page>@email.ghostinspector.com`, so emails from different environments and tests never mix. Tests read it from the page with JavaScript (`_oab.config.owner`) rather than hard-coding it. A page can set `owner: none`, or its own owner, in `pages.yml`. Never use a real library's or person's address: use `example.edu` for any other address or link.

### Checks the build makes

The build stops with an error if:

- an environment, or a page that sets its own `api`, uses the production API (`api.oa.works`) without `demo: true`, which would deposit to the real Zenodo;
- a page's URL contains `oa.works`, `openaccessbutton.org` or `shareyourpaper.org`, unless the page is marked `first_party`. The API treats deposits from such URLs as coming from OA.Works' own sites, which changes what happens to them. For the same reason, the site itself must never be hosted at an address containing one of those;
- a name, URL or config value is malformed.

## Changing pages and environments

- **Add a page:** add an entry to `pages.yml`. It's built for every environment. If a test reads the owner's inbox, give the test a page of its own so tests running at once don't read each other's emails. Name that page after the test, and use the same name in the test's depositor address, `syp-<name>-{{timestamp}}@email.ghostinspector.com`.
- **Test a pull request:** add an environment to `environments.yml` whose `embed` is that branch's Cloudflare preview (e.g. `https://<branch>.shareyourpaper.pages.dev/embed.js`), and remove it once the branch is merged.
- **Remove a page:** check no Ghost Inspector test uses it first, by searching the suites for its name.

Changes merged to `master` go live once Cloudflare Pages finishes building, usually within a minute or two. Every other branch gets its own preview address.

## Using the pages in Ghost Inspector

The ShareYourPaper suite builds its start URLs from an `environment` variable holding an environment's base address, e.g. `https://oaworks-testing-ground.pages.dev/shareyourpaper/staging`, then adds the page: `{{environment}}/community?doi=…`. A test that needs no option uses the `default` page, `{{environment}}/default`. The home page shows each environment's value. Pointing the suite at another environment means changing that one value (or the suite's data source row).

## Running locally

```
npm install
npm start
```

Then open http://localhost:8080. To build pages for any embed and API, for example code you're running yourself, set these when building; they add an environment called `local` (or `SYP_ENVIRONMENT`):

```
SYP_EMBED=http://localhost:8001/content/embed.js SYP_API=https://api.oaworks.dev npm start
```

`SYP_DEMO=true` adds `demo: true`. One limit: the embed sends deposits to the API's host with `bg.` in front (`https://bg.api.oaworks.dev`), so deposits only work against an API that has that `bg.` host.

To check the Cloudflare behaviour (extensionless URLs, headers, 404s), build and serve the output with Cloudflare's local server: `npm run build && npx wrangler pages dev _site`.

## Cloudflare Pages settings

| Setting | Value |
|---|---|
| Production branch | `master` |
| Build command | `npm run build` |
| Build output directory | `_site` |
| Node version | from `.node-version` |

## Older pages

`shareyourpaper/dev/`, `shareyourpaper/live/` and `shareyourpaper/oix*.html` are the hand-written pages from before this setup, still served by GitHub Pages at `https://oaworks.github.io/testing-ground/<path>`. The original "ShareYourPaper Website" and "ShareYourPaper vs OIX" Ghost Inspector suites still use them, so they stay until those suites retire. They're not part of the Cloudflare build. `syp-test-file.docx` and `syp_aam_incorrect_test_file.pdf` stay for the same reason; new tests use the copies in R2.
