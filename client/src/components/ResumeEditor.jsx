import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { printResume } from "./resumePrint.js";
import { buildResumeData } from "./resume/resumeData.js";
import { findTemplate } from "./resume/resumeTemplates.js";
import { usePrefill } from "./resume/usePrefill.js";
import {
  MISSING_CSS,
  flagMissing,
  missingLabels,
  resolveFilled,
  selectPlaceholder,
} from "./resume/missingFields.js";

const storedTemplateId = () => {
  try {
    return JSON.parse(sessionStorage.getItem("selectedTemplate"))?.id;
  } catch {
    return undefined;
  }
};

const listText = (items) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const ResumeEditor = () => {
  const location = useLocation();
  // The template page passes the choice (and the data it already loaded) in the route
  // state; after a page reload the choice comes from sessionStorage and the data is fetched.
  const template = findTemplate(location.state?.templateId || storedTemplateId());
  const { prefill, loading, failed, retry } = usePrefill(location.state?.prefill);

  const editorRef = useRef(null);
  const edited = useRef(false);
  const [toFill, setToFill] = useState([]); // labels of the placeholders still left
  const [blocked, setBlocked] = useState(""); // "save" or "pdf" after a blocked attempt
  const [resumeId, setResumeId] = useState(null); // set after the first save
  const [isSaving, setIsSaving] = useState(false);

  // Fill the page once the data is here. The editor is uncontrolled: React must not re-write
  // its HTML on every keystroke, or the caret jumps to the start.
  useEffect(() => {
    if (loading || !editorRef.current) return;
    editorRef.current.innerHTML = template.render(buildResumeData(prefill));
    edited.current = false;
    setBlocked("");
    setToFill(missingLabels(resolveFilled(editorRef.current)));
  }, [loading, prefill, template]);

  const handleInput = () => {
    edited.current = true;
    setToFill(missingLabels(resolveFilled(editorRef.current)));
  };

  // Clicking a placeholder selects its text, so typing replaces it instead of adding to it.
  const handleClick = (e) => {
    const el = e.target.closest?.("[data-missing]");
    if (el && el.textContent.replace(/\s+/g, " ").trim() === el.dataset.placeholder) selectPlaceholder(el);
  };

  /** True when nothing is left to fill. Otherwise shows what is missing and goes to it. */
  const readyFor = (action) => {
    const left = resolveFilled(editorRef.current);
    setToFill(missingLabels(left));
    if (!left.length) {
      setBlocked("");
      return true;
    }
    setBlocked(action);
    flagMissing(left);
    return false;
  };

  const goTo = (label) => {
    const el = [...editorRef.current.querySelectorAll("[data-missing]")].find((x) => x.dataset.label === label);
    if (el) flagMissing([el]);
  };

  const handleSave = async () => {
    if (!readyFor("save")) return;
    const content = editorRef.current.innerHTML;
    try {
      setIsSaving(true);
      const api = `${import.meta.env.VITE_API_URL}/api/resume`;
      // The first save creates the resume; later saves update the same one.
      const res = resumeId
        ? await axios.put(`${api}/${resumeId}`, { content })
        : await axios.post(`${api}/save`, { content, template: template.id });
      setResumeId(res.data.resume?._id || resumeId);
      edited.current = false;
      toast.success("Resume saved.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save the resume. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  // SAVE AS PDF: the browser prints the resume to a real text PDF, split into A4 pages,
  // that an ATS can read (see resumePrint.js).
  const handleDownload = () => {
    if (!readyFor("pdf")) return;
    try {
      printResume(editorRef.current.innerHTML);
    } catch (err) {
      console.error("PRINT ERROR:", err);
      toast.error("Could not open the print window. Try your browser's Print command instead.");
    }
  };

  const changeTemplate = (e) => {
    if (edited.current && !window.confirm("Switch template? The changes you made here will be lost.")) {
      e.preventDefault();
    }
  };

  return (
    <div className="min-h-screen bg-paper text-ink px-6 pt-6 pb-16">
      <style>{MISSING_CSS}</style>
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-6 pb-6 border-b border-ink">
          <div>
            <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight">Resume editor</h1>
            <p className="text-ink-soft mt-2">
              {template.name} template ·{" "}
              <Link
                to="/profile/templates"
                onClick={changeTemplate}
                className="font-semibold text-ink underline underline-offset-4 hover:text-pen"
              >
                Change template
              </Link>
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-2">
            <div className="flex items-center gap-3">
              <button
                onClick={handleSave}
                disabled={isSaving || loading}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md font-semibold bg-pen text-white hover:bg-pen-dark transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isSaving ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" aria-hidden="true" />
                    Saving...
                  </>
                ) : (
                  "Save"
                )}
              </button>

              <button
                onClick={handleDownload}
                disabled={loading}
                aria-describedby="pdf-hint"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md font-semibold border border-ink hover:bg-ink hover:text-paper transition-colors disabled:opacity-60"
              >
                Save as PDF
              </button>
            </div>
            <p id="pdf-hint" className="text-sm text-ink-soft max-w-xs sm:text-right">
              Opens your browser&apos;s print window. Choose <b>Save as PDF</b> as the destination.
            </p>
          </div>
        </div>

        {/* What still needs filling. After a blocked save it becomes an alert. */}
        <div className="max-w-[850px] mx-auto mb-5" aria-live="polite">
          {loading ? (
            <p className="flex items-center gap-3 text-ink-soft">
              <span className="w-4 h-4 border-2 border-rule border-t-pen rounded-full animate-spin" aria-hidden="true" />
              Filling in the template from your account and resume...
            </p>
          ) : blocked && toFill.length > 0 ? (
            <div role="alert" className="border-l-4 border-pen bg-white px-5 py-4">
              <p className="font-semibold text-pen">
                Fill in {toFill.length === 1 ? "this field" : `these ${toFill.length} fields`} before{" "}
                {blocked === "pdf" ? "saving a PDF" : "saving"}:
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {toFill.map((label) => (
                  <li key={label}>
                    <button
                      type="button"
                      onClick={() => goTo(label)}
                      className="px-3 py-1 rounded-full border border-pen text-pen text-sm font-semibold hover:bg-pen hover:text-white transition-colors"
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-ink-soft mt-3">
                Click a field to go to it. If a section does not apply to you, delete it.
              </p>
            </div>
          ) : toFill.length > 0 ? (
            <p className="text-ink-soft">
              <span className="font-semibold text-pen">
                {toFill.length} {toFill.length === 1 ? "field needs" : "fields need"} to be filled
              </span>{" "}
              ({listText(toFill)}). They are marked in red on the page. Click one to replace it.
            </p>
          ) : (
            <p className="text-ink-soft">
              Everything is filled in. Read it through once: the details were read from your files and may need a
              tidy-up.
            </p>
          )}
          {!loading && failed && (
            <p className="text-ink-soft mt-2">
              Your details could not be loaded, so the page starts empty.{" "}
              <button onClick={retry} className="font-semibold underline underline-offset-4 text-ink hover:text-pen">
                Try again
              </button>
            </p>
          )}
          {!loading && prefill?.resumeMessage && (
            <p className="text-ink-soft mt-2">
              {prefill.resumeMessage}{" "}
              <Link to="/profile/my-account" className="font-semibold text-ink underline underline-offset-4 hover:text-pen">
                Go to Account
              </Link>
            </p>
          )}
        </div>

        {/* Editable page: this element is what gets saved and exported to PDF */}
        <div
          ref={editorRef}
          contentEditable={!loading}
          suppressContentEditableWarning
          onInput={handleInput}
          onClick={handleClick}
          role="textbox"
          aria-multiline="true"
          aria-label="Resume"
          className="resume-page bg-white min-h-[1100px] max-w-[850px] mx-auto p-10 border border-rule focus:outline-none focus:ring-2 focus:ring-pen/30"
          style={{ boxShadow: "0 1px 2px rgba(28,25,23,.08), 0 14px 32px -10px rgba(28,25,23,.18)" }}
        />
      </div>
    </div>
  );
};

export default ResumeEditor;
