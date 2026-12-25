# How the profile updates itself

A GitHub Action runs `build.mjs` every morning. It asks the GitHub API for every pull request I opened on a public repo I don't own, redraws the banner, and rewrites the parts of the main README between `start` and `end` comments. It only commits when something changed.

| To change | Edit |
| :-- | :-- |
| Bio, projects, screenshots | `README.md`, outside the comments |
| The line under my name, link buttons, stack | `profile.config.json` |
| Open-source rows and logos | `featured` and `more` in `profile.config.json` |
| How the banner looks | `draw.mjs` |

**The banner.** The three slabs are the three signals of observability: logs at the bottom, traces in the middle, metrics on top. The bars on the top slab are real: merged pull requests in each of the last six 30-day stretches, with the newest in colour.

**New repos.** The first merge in a new repo is counted right away and named in the small line under the logos. To give it a logo, add a 112 by 112 image to `assets/logos` and an entry to `more` or `featured`.

**New stack icons.** Add the icon's path and colours to `icons.json`. The existing ones come from [Simple Icons](https://simpleicons.org), which is CC0. Logos belong to their projects.

If the API fails or returns a partial list, the build keeps the last good numbers from `profile/data.json`.

Run it locally with Node 22 and no packages to install:

```sh
GITHUB_TOKEN=$(gh auth token) node scripts/build.mjs
```

The fonts are Bricolage Grotesque in the banner and Figtree elsewhere, both under the SIL Open Font License in `fonts/`.
