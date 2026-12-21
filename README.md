# ProjectBreakpoint devlog

The friends' page for ProjectBreakpoint: what's in the game, the latest updates and the roadmap.
Published at <https://chruudy.github.io/projectbreakpoint-devlog/> on every push to `main`.
The Discord bot reads `updates.json` from the site and posts each new update.

This repo is public. It holds text and screenshots only, never files from the game or its asset packs.

## Add an update

1. Save 1–4 pictures into `pictures/` as 1280-wide JPGs, named by what they show:

   ```
   ffmpeg -i game-picture.png -vf scale=1280:-2 -q:v 3 pictures/what-it-shows.jpg
   ```

2. Add `content/updates/YYYY-MM-DD-short-title.md`:

   ```
   ---
   title: Get in and drive
   date: 2026-12-20 19:43
   summary: One sentence for the card and the Discord post.
   pictures:
     - first-picture.jpg | Its caption
     - second-picture.jpg | Its caption
   ---
   A few short paragraphs in plain words. **Bold** starts a topic.
   ```

   - The file name starts with the date; the time in `date` orders two updates on the same day.
   - The first picture is the big one, the card picture and the Discord picture.
   - Links and pictures inside the text are written from the site's root: `roadmap.html`, `pictures/x.jpg`.

3. Change `content/features.md` or `content/roadmap.md` if the update changes them. Sections are `## Title [tag]`:
   - features: `now` or `planned`;
   - roadmap: `done`, `next` or `later`.

4. Check, then look at it:

   ```
   npm test
   npm run build
   npm run serve
   ```

   Then open <http://localhost:4173/>.

5. Commit and push to `main`. GitHub builds and publishes the site in about a minute. The bot posts the update the next time it checks, within 10 minutes while it's online.

## What stops a publish

`npm test` and `npm run build` refuse to go on when:

- the text names one of the franchises we keep out of public pages (the list is in `lib/guard.mjs`);
- a file isn't text or a picture, such as a model, prefab, scene or sound;
- a picture is over 1 MB;
- an update lists a picture that isn't in `pictures/`;
- an update is missing its title, date or summary.

## Files

| Path | What it is |
|---|---|
| `site.json` | Name, tagline, address, front-page picture |
| `content/` | Features, roadmap, updates |
| `pictures/` | Screenshots |
| `lib/` | Reading content, pages, the feed, the guard |
| `assets/style.css` | The look |
| `build.mjs` | Builds `_site/` |
| `serve.mjs` | Shows `_site/` on localhost |
| `test/` | Tests (`node --test`) |
| `.github/workflows/publish.yml` | Tests, builds and publishes on push |
