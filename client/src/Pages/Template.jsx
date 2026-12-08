import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { buildResumeData } from "../components/resume/resumeData.js";
import { TEMPLATES } from "../components/resume/resumeTemplates.js";
import { MISSING_CSS } from "../components/resume/missingFields.js";
import { usePrefill } from "../components/resume/usePrefill.js";

const PAGE_WIDTH = 850; // the editor's page width, so previews match what you will edit

/** A scaled-down, non-interactive copy of the first part of a resume page. */
const Preview = ({ html }) => {
  const box = useRef(null);
  const [scale, setScale] = useState(0.4);

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / PAGE_WIDTH));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className="relative h-[420px] overflow-hidden bg-white border border-rule" aria-hidden="true">
      <div
        className="resume-page absolute top-0 left-0 p-10 pointer-events-none select-none"
        style={{ width: PAGE_WIDTH, transform: `scale(${scale})`, transformOrigin: "top left" }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white to-transparent" />
    </div>
  );
};

const listText = (items) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/** Labels of the "needs to be filled" placeholders in a rendered template. */
const missingIn = (html) => {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return [...new Set([...doc.querySelectorAll("[data-missing]")].map((el) => el.dataset.label))];
};

const Template = () => {
  const navigate = useNavigate();
  const { prefill, loading, failed, retry } = usePrefill();

  const data = useMemo(() => buildResumeData(prefill), [prefill]);
  const rendered = useMemo(() => TEMPLATES.map((t) => ({ ...t, html: t.render(data) })), [data]);
  const toFill = useMemo(() => missingIn(rendered[0].html), [rendered]);

  const choose = (template) => {
    sessionStorage.setItem("selectedTemplate", JSON.stringify({ id: template.id }));
    navigate("/profile/templates/my-editor", { state: { templateId: template.id, prefill } });
  };

  return (
    <div className="min-h-screen bg-paper text-ink px-6 pt-10 pb-20">
      <style>{MISSING_CSS}</style>
      <div className="max-w-6xl mx-auto">
        <header className="max-w-2xl">
          <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight">Choose a template</h1>
          <p className="text-ink-soft text-lg mt-3 leading-relaxed">
            Each template is already filled in from your account and your uploaded resume. Pick one, then edit only
            the parts that need work.
          </p>
        </header>

        <section className="mt-8 border-t border-ink pt-6 max-w-3xl" aria-live="polite">
          {loading ? (
            <p className="flex items-center gap-3 text-ink-soft">
              <span className="w-4 h-4 border-2 border-rule border-t-pen rounded-full animate-spin" aria-hidden="true" />
              Reading your account and resume...
            </p>
          ) : failed ? (
            <div role="alert" className="border-l-4 border-pen pl-4">
              <p className="font-semibold">Your details could not be loaded.</p>
              <p className="text-ink-soft mt-1">
                The templates below are empty, with every field marked to fill in.{" "}
                <button onClick={retry} className="font-semibold underline underline-offset-4 text-ink hover:text-pen">
                  Try again
                </button>
              </p>
            </div>
          ) : (
            <dl className="grid sm:grid-cols-[11rem_1fr] gap-x-6 gap-y-2 text-[15px]">
              {data.sources.account.length > 0 && (
                <>
                  <dt className="font-semibold">From your account</dt>
                  <dd className="text-ink-soft">{listText(data.sources.account)}</dd>
                </>
              )}
              {data.sources.resume.length > 0 && (
                <>
                  <dt className="font-semibold">From your resume</dt>
                  <dd className="text-ink-soft">{listText(data.sources.resume)}</dd>
                </>
              )}
              {toFill.length > 0 && (
                <>
                  <dt className="font-semibold text-pen">Needs to be filled</dt>
                  <dd className="text-pen">{listText(toFill)}</dd>
                </>
              )}
              {data.resumeMessage && (
                <dd className="sm:col-start-2 text-ink-soft">
                  {data.resumeMessage}{" "}
                  {data.resumeStatus !== "parsed" && (
                    <Link to="/profile/my-account" className="font-semibold text-ink underline underline-offset-4 hover:text-pen">
                      Go to Account
                    </Link>
                  )}
                </dd>
              )}
            </dl>
          )}
        </section>

        <ul className="mt-10 grid md:grid-cols-3 gap-8">
          {rendered.map((t) => (
            <li key={t.id} className="flex flex-col">
              <button
                type="button"
                tabIndex={-1}
                onClick={() => choose(t)}
                disabled={loading}
                className="block text-left transition-shadow hover:shadow-[0_14px_32px_-12px_rgba(28,25,23,.35)] disabled:opacity-60"
                aria-hidden="true"
              >
                {loading ? <div className="h-[420px] bg-white border border-rule animate-pulse" /> : <Preview html={t.html} />}
              </button>
              <h2 className="font-display text-2xl font-bold mt-5">{t.name}</h2>
              <p className="text-sm font-semibold text-ink-soft mt-1">Best for: {t.bestFor}</p>
              <p className="text-ink-soft mt-2 leading-relaxed flex-1">{t.description}</p>
              <button
                type="button"
                onClick={() => choose(t)}
                disabled={loading}
                className="mt-4 self-start px-5 py-2.5 rounded-md font-semibold bg-ink text-paper hover:bg-pen transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                Use {t.name}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default Template;
