// The drawn parts of the profile: the banner, the link buttons and the stack.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const widths = JSON.parse(readFileSync(join(here, "fonts", "widths.json"), "utf8"));
const icons = JSON.parse(readFileSync(join(here, "icons.json"), "utf8"));

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const n1 = (n) => Math.round(n * 10) / 10;
const measure = (s, face, size) => [...s].reduce((w, c) => w + (widths[face][c] ?? 0.6), 0) * size;
function wrap(s, face, size, max) {
  const lines = [""];
  for (const word of s.split(" ")) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (measure(next, face, size) > max && lines.at(-1)) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}
const put = (cls, x, y, s, size, fill, more = "") => `<text class="${cls}" x="${n1(x)}" y="${n1(y)}" font-size="${size}" fill="${fill}" ${more}>${esc(s)}</text>`;

function svg(W, H, label, faces, body, css = "") {
  const face = (f) => `@font-face{font-family:${f};src:url(data:font/woff2;base64,${readFileSync(join(here, "fonts", `${f}.woff2`)).toString("base64")}) format("woff2")}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n1(W)} ${n1(H)}" width="${n1(W)}" height="${n1(H)}" role="img">
<title>${esc(label)}</title>
<style>${faces.map(face).join("")}.text{font-family:text,system-ui,sans-serif;font-weight:500}${css}</style>
${body}
</svg>
`;
}

// ---- banner -----------------------------------------------------------
// Three slabs, one for each signal of observability: logs, traces and metrics.
const panels = {
  dark: { panel: "#0b0e14", edge: "#232a36", name: "#f3f5f8", line: "#98a2b3", slab: ["#323c4d", "#212938", "#171d29"], part: ["#5b6a82", "#3d4a61", "#2a3447"], accent: ["#5cd6e8", "#2ba9bf", "#1a7c90"] },
  light: { panel: "#f6f8fa", edge: "#d1d9e0", name: "#12161d", line: "#59636e", slab: ["#dde3ea", "#b7c1cd", "#9ba7b6"], part: ["#8e9cae", "#718094", "#5b697c"], accent: ["#2cb5cb", "#178ea3", "#0f6d7e"] },
};

// Isometric blocks: x runs down to the right, y down to the left, z up.
function blocks(cx, cy, s) {
  const at = (x, y, z) => `${n1(cx + (x - y) * 0.866 * s)} ${n1(cy + (x + y) * 0.5 * s - z * s)}`;
  const face = (fill, ...points) => `<path fill="${fill}" d="M${points.map((p) => at(...p)).join("L")}Z"/>`;
  return {
    flat: (x, y, z, w, d, fill) => face(fill, [x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]),
    box: (x, y, z, w, d, h, [top, left, right]) =>
      face(left, [x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]) +
      face(right, [x + w, y + d, z], [x + w, y, z], [x + w, y, z + h], [x + w, y + d, z + h]) +
      face(top, [x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]),
  };
}

function signals(cx, cy, s, bars, c) {
  const { flat, box } = blocks(cx, cy, s);
  const size = 6, thick = 0.5, step = 3.3;
  const slab = (i, body) => `<g class="slab" style="animation-delay:${n1(i * 0.12)}s">${box(0, 0, i * step, size, size, thick, c.slab)}${body(i * step + thick)}</g>`;
  const most = Math.max(...bars, 1);
  return (
    slab(0, (z) => [[3.6, 3.4], [4.35, 4.6], [5.1, 2.3]].map(([y, w], i) => flat(0.6, y, z, w, 0.42, i === 1 ? c.accent[0] : c.part[0])).join("")) +
    slab(1, (z) => [[3.65, 0.5, 2.7], [4.4, 1.7, 2.7], [5.15, 3.3, 2.1]].map(([y, x, w], i) => box(x, y, z, w, 0.5, 0.36, i === 1 ? c.accent : c.part)).join("")) +
    slab(2, (z) => bars.map((n, i) => box(0.5 + i * 0.87, 2.6, z, 0.65, 0.9, 0.3 + (n / most) * 2.3, i === bars.length - 1 ? c.accent : c.part)).join(""))
  );
}

export function banner({ bars, config, alt }, theme, narrow) {
  const c = panels[theme];
  const W = narrow ? 400 : 880;
  const size = narrow ? 63 : 71.5;
  const left = narrow ? 26 : 50;
  const lead = size * 0.96;
  const small = narrow ? 18 : 18.5;
  let y = (narrow ? 14 : 24) + size;
  let words = "";
  for (const word of config.name.split(" ")) (words += put("name", left, y, word, size, c.name)), (y += lead);
  y += narrow ? -20 : -21;
  for (const l of config.line.split("\n").flatMap((part) => wrap(part, "line", small, narrow ? 348 : 500))) (words += put("line", left + 1, y, l, small, c.line)), (y += small * 1.42);
  const s = narrow ? 15.5 : 20.4;
  const H = narrow ? y + 14.2 * s + 22 : y + 18;
  const art = signals(narrow ? 200 : 712, (narrow ? y - 4 : (H - 14.2 * s) / 2) + 8.2 * s, s, bars, c); // 8.2 blocks tall above its middle, 6 below
  return svg(W, H, alt, ["name", "line"], `<rect x="1" y="1" width="${W - 2}" height="${n1(H - 2)}" rx="17" fill="${c.panel}" stroke="${c.edge}" stroke-width="1.5"/>${words}<g stroke="${c.panel}" stroke-width="${narrow ? 1.1 : 1.4}" stroke-linejoin="round">${art}</g>`,
    `.name{font-family:name,system-ui,sans-serif;font-weight:800;letter-spacing:-.014em}.line{font-family:line,system-ui,sans-serif;font-weight:500}
.slab{animation:settle .7s cubic-bezier(.2,.9,.3,1) backwards}@keyframes settle{from{transform:translateY(-26px);opacity:0}}
@media (prefers-reduced-motion:reduce){.slab{animation:none}}`);
}

// ---- link buttons -----------------------------------------------------
const chrome = {
  dark: { ink: "#f0f6fc", soft: "#9198a1", tile: "#1c232c", accent: "#ffc46b" },
  light: { ink: "#1f2328", soft: "#59636e", tile: "#eef1f4", accent: "#b87400" },
};
const planet = (color) => `<g fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="6"/><path d="M6.500 15C3 17.600 1.200 19.600 2 20.500C3.400 22 9 19 14.500 14S22.800 4.700 21.700 3.400C21 2.600 18.600 3.800 15.600 6"/></g>`;

export function button({ icon, label }, theme) {
  const c = chrome[theme];
  const size = 16.5;
  const W = 46 + measure(label, "text", size) + 20;
  const glyph = icons[icon] ? `<path fill="${icons[icon][theme]}" d="${icons[icon].path}"/>` : planet(c.accent);
  return svg(W, 48, label, ["text"], `<rect y="3" width="${n1(W)}" height="42" rx="21" fill="${c.tile}"/><g transform="translate(17 14.500) scale(.79)">${glyph}</g>${put("text", 46, 29.8, label, size, c.ink)}`);
}

// ---- stack ------------------------------------------------------------
export function stack(groups, theme, narrow) {
  const c = chrome[theme];
  const W = narrow ? 400 : 880;
  const tile = narrow ? 54 : 60;
  const gap = narrow ? 11 : 13;
  let x = 0, y = 0, body = "";
  for (const [name, list] of Object.entries(groups)) {
    const w = list.length * tile + (list.length - 1) * gap;
    if (x && (narrow || x + w > W)) (x = 0), (y += tile + (narrow ? 56 : 62));
    body += put("text", x, y + 16, name, narrow ? 17 : 16.5, c.soft);
    let tx = x, ty = y + 28;
    for (const key of list) {
      const icon = icons[key];
      if (!icon) throw new Error(`No icon called "${key}" in scripts/icons.json.`);
      if (tx + tile > W + 1) (tx = 0), (ty += tile + gap), (y += tile + gap);
      const s = (tile * 0.52) / 24, pad = tile * 0.24;
      body += `<g transform="translate(${n1(tx)} ${n1(ty)})"><title>${esc(icon.name)}</title><rect width="${tile}" height="${tile}" rx="15" fill="${c.tile}"/><path transform="translate(${n1(pad)} ${n1(pad)}) scale(${Math.round(s * 1000) / 1000})" fill="${icon[theme]}" d="${icon.path}"/></g>`;
      tx += tile + gap;
    }
    x += w + 44;
  }
  return svg(W, y + 28 + tile, stackNames(groups), ["text"], body);
}
export const stackNames = (groups) => Object.entries(groups).map(([g, list]) => `${g}: ${list.map((k) => icons[k].name).join(", ")}.`).join(" ");
