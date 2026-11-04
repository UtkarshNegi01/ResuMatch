import { useEffect, useState } from "react";
import axios from "axios";
import { useParams, Link } from "react-router-dom";
import { FaArrowLeft } from "react-icons/fa";

const asList = (items) => (Array.isArray(items) ? items : [items]);

const Chip = ({ children, tone = "plain" }) => {
  const tones = {
    plain: "bg-white text-ink border-rule",
    fix: "bg-[#f8e3df] text-pen-dark border-[#e4b4ac]",
    ok: "bg-ink text-paper border-ink",
  };
  return (
    <span className={`inline-block px-2.5 py-1 text-[13px] font-semibold rounded border ${tones[tone]}`}>
      {children}
    </span>
  );
};

const SkillGroups = ({ groups }) => {
  const entries = Object.entries(groups);
  if (entries.length === 0) return <p className="text-ink-soft text-sm">Nothing detected.</p>;
  return (
    <div className="space-y-5">
      {entries.map(([category, items]) => (
        <div key={category}>
          <h3 className="text-sm font-semibold text-ink-soft mb-2">{category}</h3>
          <div className="flex flex-wrap gap-2">
            {asList(items).map((skill, idx) => (
              <Chip key={idx}>{skill}</Chip>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

// The analyser stores "linkedin.com/in/name" with no scheme. Used as-is in href, the browser
// treats it as a path on this site, so the link went nowhere. Always point at https.
const toLinkedInUrl = (value) => {
  const v = String(value || "").trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "");
  return /^linkedin\.com\//i.test(v) ? `https://www.${v}` : null;
};

const Result = () => {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false; // a slow answer for an old id must not overwrite the current one
    const fetchData = async () => {
      try {
        const res = await axios.get(`${import.meta.env.VITE_API_URL}/api/process/${id}`);
        if (!ignore) setData(res.data);
      } catch (err) {
        console.error(err);
        if (ignore) return;
        setError(
          err.response?.status === 404
            ? "We couldn't find this report. It may have been removed, or it belongs to another account."
            : "We couldn't load this report. Check your connection and try again."
        );
      }
    };

    fetchData();
    return () => {
      ignore = true;
    };
  }, [id]);

  if (error)
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 text-center text-ink" role="alert">
        <p className="font-display text-2xl font-bold max-w-lg">{error}</p>
        <Link
          to="/profile/dashboard"
          className="mt-6 inline-flex items-center gap-2 px-5 py-3 rounded-md font-semibold bg-pen text-white hover:bg-pen-dark transition-colors"
        >
          Run a new scan
        </Link>
      </div>
    );

  if (!data)
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-ink" role="status">
        <div className="w-10 h-10 border-4 border-rule border-t-pen rounded-full animate-spin mb-5" aria-hidden="true"></div>
        <p className="font-display text-xl">Reading your resume...</p>
      </div>
    );

  const candidate = data.Candidate || {};
  const sections = data["Resume Sections Detected"] || [];
  const skills = data["Skills Found in Resume"] || {};
  const required = data["Skills Required in JD"] || {};
  const gap = data["Skill Gap Analysis"] || {};
  const score = data["ATS Score"] || {};
  const questions = data["Interview Questions"] || [];

  const scoreNumber = parseFloat(score.Score) || 0;
  // The API label can carry an emoji; show the words only.
  const verdict = (score.Result || "").replace(/[^\x20-\x7E]/g, "").trim();
  const gapEntries = Object.entries(gap);
  const isMissing = (k) => /missing/i.test(k);
  const missingEntry = gapEntries.find(([k]) => isMissing(k));
  const missingCount = missingEntry ? asList(missingEntry[1]).filter(Boolean).length : 0;

  return (
    <div className="bg-paper text-ink min-h-screen px-6 pt-8 pb-24">
      <div className="max-w-6xl mx-auto">
        <Link
          to="/profile/dashboard"
          className="inline-flex items-center gap-2 text-sm font-medium text-ink-soft hover:text-ink"
        >
          <FaArrowLeft size={12} aria-hidden="true" /> New scan
        </Link>

        {/* Score */}
        <header className="mt-6 grid md:grid-cols-[auto_1fr] gap-x-14 gap-y-6 items-end border-b border-ink pb-10">
          <div>
            <p className="text-sm font-semibold text-ink-soft">ATS match for {candidate.Name || "your resume"}</p>
            <p className="font-display font-bold leading-none text-pen text-[6rem] sm:text-[8rem] tracking-tight mt-2">
              {Math.round(scoreNumber)}
              <span className="text-5xl sm:text-6xl align-top ml-1">%</span>
            </p>
          </div>
          <div className="max-w-xl pb-3">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              {verdict || "Analysis complete"}
            </h1>
            <div className="h-2 bg-paper-deep rounded-full mt-5 overflow-hidden" role="img" aria-label={`Score ${Math.round(scoreNumber)} out of 100`}>
              <div className="h-full bg-pen rounded-full transition-all duration-1000 ease-out" style={{ width: `${Math.min(scoreNumber, 100)}%` }} />
            </div>
            <p className="text-ink-soft mt-4 leading-relaxed">
              {missingCount > 0
                ? `Your resume is missing ${missingCount} skill${missingCount === 1 ? "" : "s"} this job asks for. Add the ones you genuinely have; the list is below.`
                : "No required skills are missing. Focus on specific results and numbers in your experience."}
            </p>
          </div>
        </header>

        <div className="grid lg:grid-cols-[1.7fr_1fr] gap-x-16 gap-y-14 mt-12">
          <div className="space-y-14">
            {/* What to fix */}
            <section aria-labelledby="fix-heading">
              <h2 id="fix-heading" className="font-display text-3xl font-bold tracking-tight">How to improve</h2>
              <div className="mt-6 border-t border-ink">
                {gapEntries.map(([category, items]) => {
                  const list = asList(items);
                  const empty = Array.isArray(items) && items.length === 0;
                  const fix = isMissing(category);
                  return (
                    <div key={category} className="grid sm:grid-cols-[11rem_1fr] gap-x-6 gap-y-2 py-5 border-b border-rule">
                      <h3 className="font-semibold">{category}</h3>
                      <div className="flex flex-wrap gap-2">
                        {empty ? (
                          <span className="text-ink-soft text-sm">None</span>
                        ) : (
                          list.map((item, idx) => (
                            <Chip key={idx} tone={fix ? "fix" : "plain"}>
                              {fix ? `+ ${item}` : item}
                            </Chip>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Skills compared */}
            <div className="grid md:grid-cols-2 gap-10">
              <section aria-labelledby="found-heading">
                <h2 id="found-heading" className="font-display text-2xl font-bold mb-5">Skills on your resume</h2>
                <SkillGroups groups={skills} />
              </section>
              <section aria-labelledby="req-heading">
                <h2 id="req-heading" className="font-display text-2xl font-bold mb-5">Skills the job asks for</h2>
                <SkillGroups groups={required} />
              </section>
            </div>

            {/* Interview prep */}
            <section aria-labelledby="iq-heading" className="bg-paper-deep border border-rule rounded-md p-7 sm:p-9">
              <h2 id="iq-heading" className="font-display text-3xl font-bold tracking-tight">Interview practice</h2>
              <p className="text-ink-soft mt-2">Questions based on the skills on your resume.</p>
              {questions.length === 0 ? (
                <p className="mt-6 text-ink-soft">No questions were generated for this scan.</p>
              ) : (
                <ol className="mt-6 space-y-5">
                  {questions.map((q, i) => (
                    <li key={i} className="grid grid-cols-[2rem_1fr] gap-3">
                      <span className="font-display text-xl font-bold text-pen leading-snug">{i + 1}</span>
                      <p className="text-lg leading-relaxed">{q}</p>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          {/* Sidebar */}
          <aside className="space-y-10 lg:border-l lg:border-rule lg:pl-10">
            <section aria-labelledby="cand-heading">
              <h2 id="cand-heading" className="font-display text-2xl font-bold mb-5">Detected profile</h2>
              <dl className="space-y-4 text-[15px]">
                {[
                  ["Name", candidate.Name],
                  ["Email", candidate.Email],
                  ["Phone", candidate.Phone],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-sm font-semibold text-ink-soft">{label}</dt>
                    <dd className="break-words">{value || <span className="text-pen-dark">Not found. An ATS may miss it too.</span>}</dd>
                  </div>
                ))}
                <div>
                  <dt className="text-sm font-semibold text-ink-soft">LinkedIn</dt>
                  <dd className="break-all">
                    {toLinkedInUrl(candidate.LinkedIn) ? (
                      <a href={toLinkedInUrl(candidate.LinkedIn)} target="_blank" rel="noopener noreferrer" className="text-pen underline underline-offset-4 hover:text-pen-dark">
                        {candidate.LinkedIn}
                      </a>
                    ) : candidate.LinkedIn ? (
                      <span>{candidate.LinkedIn}</span>
                    ) : (
                      <span className="text-ink-soft">Not found</span>
                    )}
                  </dd>
                </div>
              </dl>
            </section>

            <section aria-labelledby="sec-heading">
              <h2 id="sec-heading" className="font-display text-2xl font-bold mb-2">Sections found</h2>
              <p className="text-sm text-ink-soft mb-4">Headings the scanner recognised in your resume.</p>
              <div className="flex flex-wrap gap-2">
                {sections.map((sec, i) => (
                  <Chip key={i}>{sec}</Chip>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default Result;
