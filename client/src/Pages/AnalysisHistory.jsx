import { useEffect, useState } from "react";
import axios from "axios";
import { FaTimes } from "react-icons/fa";
import DOMPurify from "dompurify";

const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);

const Chip = ({ children, tone = "plain" }) => (
  <span
    className={`inline-block px-2.5 py-1 text-[13px] font-semibold rounded border ${
      tone === "fix" ? "bg-[#f8e3df] text-pen-dark border-[#e4b4ac]" : "bg-white text-ink border-rule"
    }`}
  >
    {children}
  </span>
);

const Modal = ({ title, onClose, wide, children }) => (
  <div
    className="fixed inset-0 bg-ink/60 flex items-center justify-center z-[200] p-4"
    onClick={onClose}
    role="dialog"
    aria-modal="true"
    aria-label={title}
  >
    <div
      className={`bg-paper w-full ${wide ? "max-w-4xl" : "max-w-3xl"} rounded-md flex flex-col max-h-[90vh] overflow-hidden`}
      style={{ boxShadow: "0 24px 60px -12px rgba(28,25,23,.45)" }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-7 py-4 border-b border-rule flex justify-between items-center">
        <h2 className="font-display text-2xl font-bold">{title}</h2>
        <button onClick={onClose} aria-label="Close" className="p-2 text-ink-soft hover:text-pen rounded">
          <FaTimes size={18} />
        </button>
      </div>
      <div className="p-7 overflow-y-auto">{children}</div>
    </div>
  </div>
);

const AnalysisHistory = () => {
  const [resumes, setResumes] = useState([]);
  const [analysis, setAnalysis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0); // bumped by "Try again" to re-run the fetch

  const [selectedResume, setSelectedResume] = useState(null);
  const [selectedAnalysis, setSelectedAnalysis] = useState(null);


  useEffect(() => {
    const fetchData = async () => {
      try {
        const [resumeRes, analysisRes] = await Promise.all([
          axios.get(`${import.meta.env.VITE_API_URL}/api/resume/user`),
          axios.get(`${import.meta.env.VITE_API_URL}/api/process/user`),
        ]);

        setResumes(resumeRes.data.resumes || []);
        setAnalysis(analysisRes.data.analysis || []);
        setLoadError(false);
      } catch (err) {
        console.error(err.response?.data || err.message);
        // Say so, instead of showing an empty history that looks like "no scans yet".
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [attempt]);

  const retry = () => {
    setLoading(true);
    setAttempt((n) => n + 1);
  };

  if (!loading && loadError) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-6 text-center text-ink" role="alert">
        <p className="font-display text-2xl font-bold">We couldn&apos;t load your history.</p>
        <p className="text-ink-soft mt-2">Check your connection, then try again.</p>
        <button
          onClick={retry}
          className="mt-6 px-5 py-3 rounded-md font-semibold bg-pen text-white hover:bg-pen-dark transition-colors"
        >
          Try again
        </button>
      </div>
    );
  }


  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-ink" role="status">
        <div className="w-10 h-10 border-4 border-rule border-t-pen rounded-full animate-spin mb-5" aria-hidden="true" />
        <p className="font-display text-xl">Loading your records...</p>
      </div>
    );
  }

  const selResult = selectedAnalysis?.result || {};
  const selGap = selResult["Skill Gap Analysis"] || {};

  return (
    <div className="min-h-screen bg-paper text-ink px-6 pt-10 pb-24">
      <div className="max-w-6xl mx-auto">
        <header className="mb-12 max-w-2xl">
          <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight">History</h1>
          <p className="text-ink-soft mt-3 text-lg">Your saved resumes and past ATS scans.</p>
        </header>

        {/* ATS reports */}
        <section className="mb-16" aria-labelledby="reports-heading">
          <div className="flex items-baseline justify-between border-b border-ink pb-3 mb-2">
            <h2 id="reports-heading" className="font-display text-2xl font-bold">ATS reports</h2>
            <span className="text-sm text-ink-soft">{analysis.length} total</span>
          </div>

          {analysis.length === 0 ? (
            <p className="py-8 text-ink-soft">No scans yet. Run one from the Dashboard and it will show up here.</p>
          ) : (
            <ul>
              {analysis.map((a) => {
                const score = parseFloat(a.result?.["ATS Score"]?.Score) || 0;
                const when = a.createdAt ? new Date(a.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
                return (
                  <li key={a._id} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-x-5 py-5 border-b border-rule">
                    <span className="font-display text-4xl font-bold text-pen leading-none">
                      {Math.round(score)}<span className="text-xl">%</span>
                    </span>
                    <div>
                      <p className="font-semibold">{score > 70 ? "Strong match" : "Room to improve"}</p>
                      {when && <p className="text-sm text-ink-soft">{when}</p>}
                    </div>
                    <button
                      onClick={() => setSelectedAnalysis(a)}
                      className="px-4 py-2 rounded-md border border-ink font-semibold text-sm hover:bg-ink hover:text-paper transition-colors"
                    >
                      View report
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Saved resumes */}
        <section aria-labelledby="resumes-heading">
          <div className="flex items-baseline justify-between border-b border-ink pb-3 mb-2">
            <h2 id="resumes-heading" className="font-display text-2xl font-bold">Saved resumes</h2>
            <span className="text-sm text-ink-soft">{resumes.length} total</span>
          </div>

          {resumes.length === 0 ? (
            <p className="py-8 text-ink-soft">No saved resumes yet. Build one in Templates and save it.</p>
          ) : (
            <ul>
              {resumes.map((r) => (
                <li key={r._id} className="grid grid-cols-[1fr_auto] items-center gap-x-5 py-5 border-b border-rule">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{r.title || "Untitled resume"}</p>
                    <p className="text-sm text-ink-soft">Template: {r.template}</p>
                  </div>
                  <button
                    onClick={() => setSelectedResume(r)}
                    className="px-4 py-2 rounded-md border border-ink font-semibold text-sm hover:bg-ink hover:text-paper transition-colors"
                  >
                    View resume
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Resume modal */}
      {selectedResume && (
        <Modal title="Resume preview" wide onClose={() => setSelectedResume(null)}>
          <div
            className="bg-white p-10 border border-rule min-h-[500px]"
            dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(selectedResume.content || "") }}
          />
        </Modal>
      )}

      {/* Analysis modal */}
      {selectedAnalysis && (
        <Modal title="ATS report" onClose={() => setSelectedAnalysis(null)}>
          <div className="flex flex-wrap items-end gap-x-8 gap-y-2 pb-6 border-b border-ink">
            <p className="font-display text-7xl font-bold text-pen leading-none">
              {Math.round(parseFloat(selResult["ATS Score"]?.Score) || 0)}<span className="text-3xl">%</span>
            </p>
            <p className="font-display text-2xl font-bold pb-1">
              {(selResult["ATS Score"]?.Result || "").replace(/[^\x20-\x7E]/g, "").trim()}
            </p>
          </div>

          <h3 className="font-display text-xl font-bold mt-8 mb-3">How to improve</h3>
          <div className="space-y-4">
            <div>
              <p className="text-sm font-semibold text-ink-soft mb-2">Missing skills</p>
              <div className="flex flex-wrap gap-2">
                {asList(selGap["Missing Skills"]).length === 0 ? (
                  <span className="text-sm text-ink-soft">None</span>
                ) : (
                  asList(selGap["Missing Skills"]).map((s, i) => <Chip key={i} tone="fix">+ {s}</Chip>)
                )}
              </div>
            </div>
            <div>
              <p className="text-sm font-semibold text-ink-soft mb-2">Matched skills</p>
              <div className="flex flex-wrap gap-2">
                {asList(selGap["Matched Skills"]).length === 0 ? (
                  <span className="text-sm text-ink-soft">None</span>
                ) : (
                  asList(selGap["Matched Skills"]).map((s, i) => <Chip key={i}>{s}</Chip>)
                )}
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-8 mt-10">
            <div>
              <h3 className="font-display text-xl font-bold mb-3">On your resume</h3>
              {Object.entries(selResult["Skills Found in Resume"] || {}).map(([category, skills], i) => (
                <div key={i} className="mb-4">
                  <p className="text-sm font-semibold text-ink-soft mb-2">{category}</p>
                  <div className="flex flex-wrap gap-2">
                    {asList(skills).map((s, idx) => <Chip key={idx}>{s}</Chip>)}
                  </div>
                </div>
              ))}
            </div>
            <div>
              <h3 className="font-display text-xl font-bold mb-3">The job asks for</h3>
              {Object.entries(selResult["Skills Required in JD"] || {}).map(([category, skills], i) => (
                <div key={i} className="mb-4">
                  <p className="text-sm font-semibold text-ink-soft mb-2">{category}</p>
                  <div className="flex flex-wrap gap-2">
                    {asList(skills).map((s, idx) => <Chip key={idx}>{s}</Chip>)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <h3 className="font-display text-xl font-bold mt-10 mb-4">Interview practice</h3>
          <ol className="space-y-4">
            {asList(selResult["Interview Questions"]).map((q, i) => (
              <li key={i} className="grid grid-cols-[1.75rem_1fr] gap-2">
                <span className="font-display font-bold text-pen">{i + 1}</span>
                <p className="leading-relaxed">{q}</p>
              </li>
            ))}
          </ol>
        </Modal>
      )}
    </div>
  );
};

export default AnalysisHistory;
