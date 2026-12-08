import { isMissing } from "./resumeData.js";

/*
 * The resume templates. Each one turns the data from resumeData.js into HTML for the editor.
 *
 * All three are single-column with real text, so an ATS reads them in order (two-column
 * layouts and text in images are common reasons an ATS misreads a resume). Headings keep
 * letter-spacing at 0.5px or less: wider tracking makes PDF text read as "S U M M A R Y",
 * which a parser no longer recognises as a heading. Styles are inline because the
 * editor's HTML is printed on its own (see resumePrint.js).
 *
 * Every value is HTML-escaped: the content comes from the user's own uploaded file, which
 * must not be able to inject markup into the page.
 */

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** A placeholder the user has to fill in. Its text is kept in data-placeholder so the
 * editor can tell when it has been changed. */
const placeholder = ({ key, label, hint }, block = false) => {
  const text = block && hint ? hint : label;
  const attrs = `data-missing="${esc(key)}" data-label="${esc(label)}" data-placeholder="${esc(text)}"`;
  return block ? `<p ${attrs}>${esc(text)}</p>` : `<span ${attrs}>${esc(text)}</span>`;
};

/** A value that is a string, a missing marker, or a list of both. */
const inline = (v) => {
  if (Array.isArray(v)) return v.map(inline).join("");
  if (isMissing(v)) return placeholder(v.missing);
  return esc(v ?? "");
};

/** "Languages: Python, SQL" -> "<b>Languages:</b> Python, SQL" for short labels. */
const labelled = (text) => {
  if (typeof text !== "string") return inline(text);
  const m = /^([^:]{2,30}):\s+(.+)$/.exec(text);
  return m ? `<b>${esc(m[1])}:</b> ${esc(m[2])}` : esc(text);
};

const DATE_SEP = "&nbsp;|&nbsp; ";

const blocksHtml = (blocks, s) => {
  let html = "";
  let list = [];
  const flush = () => {
    if (list.length) html += `<ul style="${s.ul}">${list.join("")}</ul>`;
    list = [];
  };
  for (const b of blocks) {
    // Dates stay on the title's own line, right after it. A right-aligned date column
    // looks tidy, but PDF readers (and ATS parsers) often lift a short date like "2024"
    // out of its line and place it next to another section.
    const dates = b.dates ? `<span style="${s.dates}">${DATE_SEP}${inline(b.dates)}</span>` : "";
    if (b.kind === "bullet") {
      list.push(`<li style="${s.li}">${inline(b.text)}${b.dates ? ` (${inline(b.dates)})` : ""}</li>`);
      continue;
    }
    flush();
    html +=
      b.kind === "title"
        ? `<p style="${s.title}"><b>${inline(b.text)}</b>${dates}</p>`
        : `<p style="${s.text}">${labelled(b.text)}${dates}</p>`;
  }
  flush();
  return html;
};

/** A section's body: its blocks, a list of words, or a placeholder paragraph. */
const body = (value, s) => {
  if (isMissing(value)) return placeholder(value.missing, true);
  if (Array.isArray(value) && typeof value[0] === "string") return `<p style="${s.text}">${esc(value.join(", "))}</p>`;
  return blocksHtml(value, s);
};

const contactLine = (c, sep) =>
  [c.email, c.phone, c.linkedin].map(inline).join(`<span style="color:#9a948a">${sep}</span>`);

const SECTION_TITLES = {
  summary: "Summary",
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  skills: "Skills",
  certifications: "Certifications",
  achievements: "Achievements",
  interests: "Interests",
};

/** Builds a template from its styles, header and section order. */
const makeTemplate = ({ font, color, header, heading, s, order, titles = {}, withSchool = false }) => (data) => {
  const sections = order
    .map((key) => {
      let html;
      if (key === "education") {
        // The college entry (or its placeholder) always shows; school rows follow it.
        const school = withSchool ? data.education.school : [];
        html = body(data.education.college, s) + (school.length ? blocksHtml(school, s) : "");
      } else if (data[key] == null) {
        return ""; // optional section with nothing in it
      } else {
        html = body(data[key], s);
      }
      return `<h2 style="${heading}">${esc(titles[key] || SECTION_TITLES[key])}</h2>${html}`;
    })
    .join("");
  return `<div style="font-family:${font};color:${color};font-size:14px;line-height:1.5;">${header(data)}${sections}</div>`;
};

// ── Classic: serif, centred header, ruled headings. Experience first. ──────────────
const classicStyles = {
  ul: "margin:4px 0 10px 0;padding-left:20px;list-style:disc outside;",
  li: "margin:2px 0;",
  title: "margin:10px 0 2px;",
  text: "margin:4px 0;",
  dates: "font-style:italic;color:#555;",
};
const classic = makeTemplate({
  font: "Georgia, 'Times New Roman', serif",
  color: "#1f1f1f",
  s: classicStyles,
  heading:
    "font-size:13px;letter-spacing:0.5px;text-transform:uppercase;border-bottom:1px solid #1f1f1f;padding-bottom:3px;margin:20px 0 8px;font-weight:bold;",
  header: (d) =>
    `<h1 style="text-align:center;font-size:28px;letter-spacing:1px;text-transform:uppercase;margin:0 0 6px;font-weight:normal;">${inline(d.name)}</h1>` +
    `<p style="text-align:center;font-size:13px;margin:0 0 6px;">${contactLine(d.contact, " · ")}</p>`,
  order: ["summary", "experience", "projects", "education", "skills", "certifications", "achievements", "interests"],
});

// ── Modern: sans-serif, left-aligned, one accent colour. Skills near the top. ───────
const ACCENT = "#1d4e89";
const modern = makeTemplate({
  font: "Arial, Helvetica, sans-serif",
  color: "#222",
  s: { ...classicStyles, dates: `color:#555;font-size:13px;` },
  heading: `font-size:15px;color:${ACCENT};text-transform:uppercase;letter-spacing:0.5px;margin:22px 0 8px;padding-left:10px;border-left:4px solid ${ACCENT};font-weight:bold;`,
  header: (d) =>
    `<h1 style="font-size:32px;color:${ACCENT};margin:0 0 4px;font-weight:bold;">${inline(d.name)}</h1>` +
    `<p style="font-size:13px;color:#444;margin:0 0 14px;padding-bottom:12px;border-bottom:2px solid ${ACCENT};">${contactLine(d.contact, "  |  ")}</p>`,
  order: ["summary", "skills", "experience", "projects", "education", "certifications", "achievements", "interests"],
});

// ── Student: compact, education and projects first, school marks included. ──────────
const student = makeTemplate({
  font: "'Segoe UI', Calibri, Arial, sans-serif",
  color: "#1c1917",
  withSchool: true,
  s: { ...classicStyles, title: "margin:8px 0 2px;", li: "margin:1px 0;", dates: "color:#57534e;font-size:13px;" },
  heading:
    "font-size:13px;text-transform:uppercase;letter-spacing:0.5px;background:#f1ede4;padding:4px 8px;margin:18px 0 6px;font-weight:bold;",
  header: (d) =>
    `<h1 style="font-size:26px;margin:0 0 2px;font-weight:bold;">${inline(d.name)}</h1>` +
    `<p style="font-size:13px;color:#44403c;margin:0 0 4px;">${contactLine(d.contact, " • ")}</p>`,
  titles: { experience: "Internships & Experience", skills: "Technical Skills" },
  order: ["summary", "education", "skills", "projects", "experience", "certifications", "achievements", "interests"],
});

export const TEMPLATES = [
  {
    id: "classic",
    name: "Classic",
    bestFor: "Experienced roles and formal applications",
    description: "Serif type, centred header and ruled section headings. Experience comes first.",
    render: classic,
  },
  {
    id: "modern",
    name: "Modern",
    bestFor: "Tech and product roles",
    description: "Clean sans-serif with one accent colour. Skills sit near the top for a quick scan.",
    render: modern,
  },
  {
    id: "student",
    name: "Student",
    bestFor: "Freshers, internships and campus placements",
    description: "Compact. Education and projects first, with your Class X and XII marks.",
    render: student,
  },
];

export const findTemplate = (id) => TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
