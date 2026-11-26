import DOMPurify from "dompurify";

/*
 * "Save as PDF" for the resume editor, done by the browser's own print engine.
 *
 * The old export took a screenshot of the page (html2canvas) and put that image in a PDF.
 * That PDF had no text an ATS could read, and anything past the first A4 page was cut off.
 * Printing keeps real, selectable text and splits long resumes into proper pages.
 *
 * Page margins: @page margin is 0 so the browser has no room to print its own header and
 * footer (date, page title, URL). The top and bottom space on every page comes from an
 * empty <thead>/<tfoot> row, which browsers repeat on each printed page; the side space is
 * cell padding.
 */

const PAGE_MARGIN_Y = "14mm";
const PAGE_MARGIN_X = "16mm";

const PRINT_CSS = `
  @page { size: A4; margin: 0; }
  html, body { margin: 0; padding: 0; background: #fff; }
  body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sheet { width: 100%; border-collapse: collapse; border-spacing: 0; }
  .sheet > * > tr > td { padding: 0 ${PAGE_MARGIN_X}; vertical-align: top; }
  .gap { height: ${PAGE_MARGIN_Y}; }

  /* Keep headings with what follows them, and never split a line item across pages. */
  h1, h2, h3, h4, h5, h6 { break-after: avoid; page-break-after: avoid; break-inside: avoid; }
  li, img, tr { break-inside: avoid; page-break-inside: avoid; }
  p { orphans: 3; widows: 3; }
  /* A job or degree title stays on the same page as its bullet list. */
  p:has(+ ul), p:has(+ ol) { break-after: avoid; page-break-after: avoid; }
  hr { break-after: avoid; page-break-after: avoid; }
`;

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/**
 * The document title becomes the suggested file name in the Save as PDF dialog, so build it
 * from the first heading: "JACQUELINE THOMPSON" -> "Jacqueline Thompson - Resume".
 */
export const resumeFileTitle = (bodyHtml) => {
  const heading = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(bodyHtml || "")?.[1] || "";
  let name = heading
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[<>:"/\\|?*]/g, "") // characters a file name cannot hold
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  if (name && name === name.toUpperCase()) {
    name = name.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (m) => m.toUpperCase());
  }
  return name ? `${name} - Resume` : "Resume";
};

/** The complete HTML page that gets printed. `bodyHtml` must already be sanitised. */
export const buildPrintDocument = (bodyHtml, title = "Resume") => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>${PRINT_CSS}</style>
</head>
<body>
<table class="sheet" role="presentation">
<thead><tr><td><div class="gap"></div></td></tr></thead>
<tfoot><tr><td><div class="gap"></div></td></tr></tfoot>
<tbody><tr><td>${bodyHtml}</td></tr></tbody>
</table>
</body>
</html>`;

/**
 * Open the browser's print dialog for the resume. The user picks "Save as PDF".
 * The content is printed from a hidden frame, so the app's own page is not printed.
 */
export const printResume = (rawHtml) => {
  // The editor holds whatever the user typed or pasted, so strip scripts and handlers
  // before it is loaded into a frame on this site.
  const bodyHtml = DOMPurify.sanitize(rawHtml || "");

  document.querySelectorAll("iframe[data-resume-print]").forEach((f) => f.remove());

  const frame = document.createElement("iframe");
  frame.setAttribute("data-resume-print", "");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  Object.assign(frame.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });

  frame.addEventListener(
    "load",
    () => {
      const win = frame.contentWindow;
      // Some browsers return from print() at once and fire afterprint later, so remove the
      // frame only once printing is over.
      win.addEventListener("afterprint", () => setTimeout(() => frame.remove(), 0), { once: true });
      win.focus();
      win.print();
    },
    { once: true }
  );

  frame.srcdoc = buildPrintDocument(bodyHtml, resumeFileTitle(bodyHtml));
  document.body.appendChild(frame);
};
