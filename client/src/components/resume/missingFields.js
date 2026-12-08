/*
 * "Needs to be filled" placeholders in the resume editor.
 *
 * A placeholder is any element with data-missing (made by resumeTemplates.js). Once the
 * user types over it, it is a normal part of the resume: the attributes come off, and with
 * them the highlight. Deleting a placeholder (say, an Experience section a fresher does not
 * need) also clears it. Saving is blocked while any placeholder is left.
 */

/** Styles for placeholders, scoped to the element with class "resume-page". */
export const MISSING_CSS = `
  .resume-page [data-missing] {
    background: #fdecea;
    color: #9f1d12;
    outline: 1.5px dashed #c0392b;
    outline-offset: 1px;
    border-radius: 2px;
    cursor: text;
  }
  .resume-page p[data-missing] { padding: 6px 8px; font-style: italic; }
  .resume-page p[data-missing]::before {
    content: "Needs to be filled";
    display: block;
    font: 700 10px/1.6 system-ui, sans-serif;
    font-style: normal;
    letter-spacing: .08em;
    text-transform: uppercase;
    color: #b42318;
  }
  .resume-page [data-missing][data-flagged] {
    outline: 2px solid #b42318;
    box-shadow: 0 0 0 4px rgba(180, 35, 24, .18);
  }
`;

const textOf = (el) => el.textContent.replace(/\s+/g, " ").trim();

/** Remove the placeholder marking from every placeholder the user has typed over.
 * Returns the placeholders that are still unfilled. */
export const resolveFilled = (root) => {
  const left = [];
  for (const el of root.querySelectorAll("[data-missing]")) {
    const text = textOf(el);
    if (text && text !== el.dataset.placeholder) {
      for (const a of ["data-missing", "data-label", "data-placeholder", "data-flagged"]) el.removeAttribute(a);
    } else {
      left.push(el);
    }
  }
  return left;
};

/** Labels of the unfilled placeholders, once each, in page order. */
export const missingLabels = (elements) => [...new Set(elements.map((el) => el.dataset.label))];

/** Put the caret on a placeholder with its text selected, so typing replaces it. */
export const selectPlaceholder = (el) => {
  // Select the text node(s) inside the element, not the element itself: typing over a
  // selection that includes the element's own boundaries can make the browser delete the
  // element and copy its highlight onto the new text.
  const range = document.createRange();
  const first = el.firstChild;
  const last = el.lastChild;
  if (first && first.nodeType === Node.TEXT_NODE && last && last.nodeType === Node.TEXT_NODE) {
    range.setStart(first, 0);
    range.setEnd(last, last.textContent.length);
  } else {
    range.selectNodeContents(el);
  }
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
};

/** Highlight the unfilled placeholders and move to the first one. */
export const flagMissing = (elements) => {
  elements.forEach((el) => el.setAttribute("data-flagged", ""));
  const first = elements[0];
  if (!first) return;
  first.scrollIntoView({ behavior: "smooth", block: "center" });
  first.closest("[contenteditable]")?.focus({ preventScroll: true });
  selectPlaceholder(first);
};
