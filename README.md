# ProjectBreakpoint devlog

One page with short updates on the game. `assets/radio.js` turns it into a radio: the dial shows a moving window of nearby updates. Presets filter the broadcasts. The archive searches titles, text and dates. Without scripts it is a plain list, newest first.
It's published at <https://chruudy.github.io/projectbreakpoint-devlog/> on every push to `main`.
The Discord bot reads `updates.json` from the site and posts each new update.

This repo is public. It holds text and screenshots only, never files from the game or its asset packs.

## Add an update

1. Save one or two pictures into `pictures/` as 1280-wide JPGs, named by what they show:

   ```
   ffmpeg -i game-picture.png -vf scale=1280:-2 -q:v 3 pictures/what-it-shows.jpg
   ```

2. Add `content/updates/YYYY-MM-DD-short-title.md`:

   ```
   ---
   title: Get in and drive
   date: 2026-12-20 19:43
   topic: Driving
   pictures:
     - sedan-downtown.jpg | A sedan downtown
     - burnout.jpg | Gas and brake together
   ---
   Two or three sentences in plain words: what you can do now that you couldn't before.
   ```

   - Optional topic presets are `Driving`, `Heists`, `City`, `Heat` and `Crew & more`. New posts default to the last one. Topics stay out of the Discord feed.
   - The file name starts with the date. The time in `date` orders two updates on the same day.
   - The first picture also goes to Discord.
   - The text goes to Discord as well, so links must be full `https://` addresses.

3. Check it, then look at it:

   ```
   npm test
   npm run build
   npm run serve
   ```

   Then open <http://localhost:4173/>.

4. Commit and push to `main`.
   - GitHub builds and publishes the page in about a minute.
   - The bot posts the update the next time it checks: within 10 minutes, while it's online.

## Change the roadmap

Edit `roadmap.json`. The `stops` array holds the milestones in display order. Set each state to `done`, `now`, `next` or `later`. The milestones have their own link at `#roadmap/milestones`.

Each item in `places` has a permanent `#roadmap/<id>` link. Use `built` for a location in the development build, `working` for active work, and `proposed` for a possible site. Set `shot` to a published picture filename to link the related update. Position the pin on the simplified 1200 × 1000 drawing in `lib/chart.mjs`, measured from the top left. Choose an icon from `lib/roadmap.mjs` and set the label to `east`, `west`, `north`, `south` or `small` (shown on zoom). Check the spacing on desktop and phone.

Roadmap edits leave the Discord feed alone.

## What stops a publish

`npm test` and `npm run build` stop when:

- the text names one of the franchises we keep out of public pages (the list is in `lib/guard.mjs`);
- a file isn't text or a picture, such as a model, prefab, scene or sound;
- a picture is over 1 MB, isn't in `pictures/`, or no update uses it;
- an update has no title, date or text, or a link that isn't a full address;
- an update is over 600 characters (the tests check it, to keep updates short).
