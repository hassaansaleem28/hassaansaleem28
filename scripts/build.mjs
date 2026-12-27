// Redraws the profile pictures and the live parts of README.md.
// Node standard library only. Run: GITHUB_TOKEN=$(gh auth token) node scripts/build.mjs
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { fetchData } from "./data.mjs";
import { banner, button, stack, stackNames } from "./draw.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const at = (...p) => join(root, ...p);
const config = JSON.parse(readFileSync(at("profile.config.json"), "utf8"));
const { user } = config;
const dataFile = at("profile", "data.json");
mkdirSync(at("profile"), { recursive: true });

async function load() {
  const saved = existsSync(dataFile) ? JSON.parse(readFileSync(dataFile, "utf8")) : null;
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    if (!saved) throw new Error("Set GITHUB_TOKEN for the first run.");
    console.log("No GITHUB_TOKEN, using the saved data.");
    return saved;
  }
  try {
    const live = await fetchData(user, token);
    // GitHub search sometimes returns a partial list. Merged PRs don't disappear in bulk, so don't publish one.
    if (saved && live.merged.length < saved.merged.length * 0.9)
      throw new Error(`only ${live.merged.length} merged PRs came back, expected about ${saved.merged.length}`);
    writeFileSync(dataFile, JSON.stringify(live, null, 1) + "\n");
    return live;
  } catch (err) {
    if (!saved) throw err;
    console.log(`::warning::Kept the last good numbers: ${err.message}`);
    return saved;
  }
}

// ---- numbers ----------------------------------------------------------
const data = await load();
const known = new Map([...config.featured, ...config.more].flatMap((g) => g.repos.map((repo) => [repo, g])));
const nameOf = (repo) => known.get(repo)?.name ?? repo.split("/")[1];
const prs = [...data.merged]
  .sort((a, b) => a.merged.localeCompare(b.merged));
// The bars on the banner: merged pull requests in each of the last six 30-day stretches, newest last.
// Counted from the end of today, so hourly runs don't move them during the day.
const today = process.env.PROFILE_NOW ? +new Date(process.env.PROFILE_NOW) : Date.now();
const now = Math.ceil(today / 86_400_000) * 86_400_000;
const bars = Array(6).fill(0);
for (const p of prs) {
  const ago = Math.floor((now - new Date(p.merged)) / (30 * 86_400_000));
  if (ago >= 0 && ago < 6) bars[5 - ago]++;
}
const count = (repos) => prs.filter((p) => repos.includes(p.repo)).length;
const search = (...terms) => `https://github.com/search?type=pullrequests&q=${encodeURIComponent(["is:pr", `author:${user}`, ...terms].join(" "))}`;
const mergedIn = (repos) => search("is:merged", ...repos.map((r) => `repo:${r}`));

// ---- pictures ---------------------------------------------------------
const html = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const raw = (path) => `https://raw.githubusercontent.com/${user}/${user}/main/${path}`;
function save(name, body) {
  writeFileSync(at("profile", name), body);
  return `${raw(`profile/${name}`)}?v=${createHash("sha1").update(body).digest("hex").slice(0, 8)}`;
}
function picture(name, draw, alt, attrs, narrowToo) {
  const dark = save(`${name}-dark.svg`, draw("dark", false));
  const light = save(`${name}-light.svg`, draw("light", false));
  const phone = narrowToo
    ? `<source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="${save(`${name}-dark-phone.svg`, draw("dark", true))}"><source media="(max-width: 600px)" srcset="${save(`${name}-light-phone.svg`, draw("light", true))}">`
    : "";
  return `<picture>${phone}<source media="(prefers-color-scheme: dark)" srcset="${dark}"><img src="${light}" ${attrs} alt="${html(alt)}"></picture>`;
}
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const alt = `${config.name}. ${config.line.replace(/\n/g, " ")}`;

const header = `<p>${picture("banner", (t, n) => banner({ bars, config, alt }, t, n), alt, 'width="100%"', true)}</p>
<p>${config.links.map((l) => `<a href="${html(l.url)}">${picture(`link-${slug(l.icon)}`, (t) => button(l, t), l.label, 'height="44"')}</a>`).join("&nbsp;")}</p>`;

// ---- open source ------------------------------------------------------
const md = (s) => s.replace(/[\\`*_[\]<>|~]/g, "\\$&");
const skip = new RegExp(config.skipInLatest, "i");
const last = prs.findLast((p) => !skip.test(p.title));
// "fix(trace): Prevent ..." reads better here as "Prevent ..."
const plain = last.title.replace(/^[a-z]+(\([^)]*\))?!?:\s*/i, "").replace(/^Fixes #\d+:?\s*/i, "").replace(/^./, (l) => l.toUpperCase());
const day = new Date(last.merged).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
const open = data.open.length;
const waiting = open ? ` and [${open} more in review](${search("is:open", `-user:${user}`)})` : "";
const intro = `**${prs.length} merged pull requests** in projects I don't own${waiting}. The latest is [${md(plain)}](${last.url}) in ${md(nameOf(last.repo))}, ${day}.`;

const logo = (g, size) => `<img src="${raw(`assets/logos/${g.logo}.webp`)}" width="${size}" alt="">`;
const rows = [...config.featured].sort((a, b) => count(b.repos) - count(a.repos)).map(
  (g) => `<tr>
<td width="104" align="center">${logo(g, 48)}<br><sub><a href="${html(mergedIn(g.repos))}">${count(g.repos)}&nbsp;merged</a></sub></td>
<td width="742"><b><a href="https://github.com/${g.repos[0]}">${html(g.name)}</a></b><br>${html(g.did)}</td>
</tr>`,
);
const cell = Math.floor(846 / config.more.length);
const grid = config.more.map((g) => `<td width="${cell}" align="center">${logo(g, 48)}<br><sub><b>${html(g.name)}</b><br><a href="${html(mergedIn(g.repos))}">${count(g.repos)}&nbsp;merged</a></sub></td>`);
// Repos without a logo in the config still get counted and named.
const rest = [...new Set(prs.filter((p) => !known.has(p.repo)).map((p) => p.repo))].map((r) => `${count([r])} in [${md(r.split("/")[1])}](${mergedIn([r])})`);
const openSource = `${intro}

<table>
${rows.join("\n")}
</table>

<table>
<tr>
${grid.join("\n")}
</tr>
</table>${rest.length ? `\n\n<sub>Plus ${rest.join(", ")}.</sub>` : ""}`;

const stackMd = `<p>${picture("stack", (t, n) => stack(config.stack, t, n), stackNames(config.stack), 'width="100%"', true)}</p>`;

// ---- README -----------------------------------------------------------
let readme = readFileSync(at("README.md"), "utf8");
for (const [name, body] of Object.entries({ header, "open-source": openSource, stack: stackMd })) {
  const block = new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`);
  if (!block.test(readme)) console.log(`No ${name} markers in README.md, skipping that part.`);
  readme = readme.replace(block, (_, a, b) => `${a}\n${body}\n${b}`);
}
writeFileSync(at("README.md"), readme);
console.log(`${prs.length} merged, ${data.open.length} in review, last six months ${bars.join(" ")}`);
