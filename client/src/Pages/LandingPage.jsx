import { FaArrowRight } from "react-icons/fa";
import { useNavigate } from "react-router-dom";

const team = ["Utkarsh Negi", "Rahul Kumar", "Tanishk Goswami", "Tanishk Negi"];

// One real inbox for feedback, set in client/.env. Without it the section shows names only.
// (Public throwaway inboxes such as mailinator can be read by anyone, so never use one here.)
const contactEmail = (import.meta.env.VITE_CONTACT_EMAIL || "").trim();

const steps = [
  {
    title: "Upload your resume",
    text: "Drop in a PDF. We read the text the same way an applicant tracking system would.",
  },
  {
    title: "Paste the job description",
    text: "The role you are applying for is the yardstick. Every score is measured against it.",
  },
  {
    title: "Read the markup",
    text: "You get an ATS score, the skills you already show, the ones you are missing, and interview questions to practise.",
  },
];

const outputs = [
  ["ATS match score", "A single percentage for how closely your resume matches the role, with a plain-language verdict."],
  ["Skill gap", "Matched skills, missing skills and bonus skills, side by side, so you know exactly what to add."],
  ["Interview questions", "Questions drawn from the skills you actually list, ready to rehearse before the call."],
  ["Resume editor", "Pick a template, edit in place and export a clean PDF when the fixes are in."],
];

/* A sample resume marked up in red pen. Content is illustrative. */
const MarkedResume = () => (
  <div className="relative w-full max-w-[460px] mx-auto lg:ml-auto">
    <div
      className="relative bg-white px-8 py-9 sm:px-10 sm:py-10 -rotate-1"
      style={{ boxShadow: "0 1px 2px rgba(28,25,23,.08), 0 14px 32px -10px rgba(28,25,23,.22)" }}
    >
      <p className="font-display text-2xl font-bold text-ink leading-none">Priya Sharma</p>
      <p className="text-[13px] text-ink-soft mt-1.5">Software Engineer · priya@example.com</p>
      <div className="h-px bg-rule my-5" />

      <p className="text-[11px] font-bold tracking-wide uppercase text-ink-soft mb-2">Skills</p>
      <p className="text-[15px] leading-8 text-ink">
        <span className="relative inline-block">
          Python
          <svg className="absolute -inset-x-2 -inset-y-1 w-[calc(100%+16px)] h-[calc(100%+8px)] overflow-visible" viewBox="0 0 70 30" preserveAspectRatio="none" aria-hidden="true">
            <ellipse className="pen-stroke" style={{ "--len": 200, "--d": "500ms" }} cx="35" cy="15" rx="33" ry="13" fill="none" stroke="#b42a18" strokeWidth="1.6" />
          </svg>
        </span>
        , SQL, React, Node.js,{" "}
        <span className="relative inline-block">
          REST APIs
          <svg className="absolute left-0 right-0 -bottom-0.5 w-full h-2 overflow-visible" viewBox="0 0 80 6" preserveAspectRatio="none" aria-hidden="true">
            <path className="pen-stroke" style={{ "--len": 90, "--d": "1000ms" }} d="M0 4 Q 20 0 40 3 T 80 3" fill="none" stroke="#b42a18" strokeWidth="1.6" />
          </svg>
        </span>
      </p>

      <p className="text-[11px] font-bold tracking-wide uppercase text-ink-soft mt-6 mb-2">Experience</p>
      <p className="text-[15px] leading-7 text-ink">
        Built backend services for a student placement portal.{" "}
        <span className="relative inline-block">
          Worked on deployment
          <svg className="absolute left-0 right-0 -bottom-0.5 w-full h-2 overflow-visible" viewBox="0 0 120 6" preserveAspectRatio="none" aria-hidden="true">
            <path className="pen-stroke" style={{ "--len": 130, "--d": "1500ms" }} d="M0 3 Q 30 0 60 3 T 120 3" fill="none" stroke="#b42a18" strokeWidth="1.6" />
          </svg>
        </span>
        .
      </p>
      <div className="mt-5 space-y-2.5" aria-hidden="true">
        <div className="h-2 bg-paper-deep rounded-sm w-11/12" />
        <div className="h-2 bg-paper-deep rounded-sm w-9/12" />
      </div>
    </div>

    {/* Margin notes */}
    <p className="pen-note absolute -top-3 right-2 sm:-right-6 font-display italic text-pen text-[15px] rotate-2" style={{ "--d": "900ms" }}>
      matches the job
    </p>
    <p className="pen-note absolute top-[56%] -right-1 sm:-right-10 max-w-[150px] font-display italic text-pen text-[15px] leading-snug rotate-1" style={{ "--d": "1900ms" }}>
      add numbers: how many users? how much faster?
    </p>
    <p className="pen-note absolute bottom-6 -left-1 sm:-left-8 max-w-[140px] font-display italic text-pen text-[15px] leading-snug -rotate-2" style={{ "--d": "2300ms" }}>
      missing: Docker, AWS
    </p>

    <div
      className="pen-note absolute -bottom-6 right-4 sm:right-0 bg-paper border-2 border-pen text-pen px-4 py-2 rotate-3"
      style={{ "--d": "2800ms" }}
    >
      <p className="font-display text-3xl font-bold leading-none">62%</p>
      <p className="text-[11px] font-bold uppercase tracking-wide mt-1">ATS match</p>
    </div>
    <p className="text-[12px] text-ink-soft mt-10 text-center lg:text-right">Sample resume, for illustration.</p>
  </div>
);

const LandingPage = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-paper text-ink font-sans">
      {/* NAV */}
      <header className="sticky top-0 z-50 bg-paper/95 border-b border-rule">
        <nav className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between" aria-label="Main">
          <a href="/" className="font-display text-xl font-bold tracking-tight">Talent Scan</a>
          <div className="flex items-center gap-6 sm:gap-8 text-[15px] font-medium">
            <a href="#how" className="hidden sm:inline text-ink-soft hover:text-ink">How it works</a>
            <a href="#team" className="hidden sm:inline text-ink-soft hover:text-ink">Team</a>
            <button onClick={() => navigate("/login")} className="text-ink-soft hover:text-ink">Log in</button>
            <button
              onClick={() => navigate("/register")}
              className="px-4 py-2 bg-ink text-paper rounded-md font-semibold hover:bg-pen transition-colors"
            >
              Sign up
            </button>
          </div>
        </nav>
      </header>

      <main>
        {/* HERO */}
        <section className="max-w-6xl mx-auto px-6 pt-16 pb-24 lg:pt-24 lg:pb-32 grid lg:grid-cols-[1.05fr_0.95fr] gap-16 lg:gap-12 items-center">
          <div>
            <h1 className="font-display text-[2.75rem] sm:text-6xl lg:text-[4.25rem] font-bold leading-[1.04] tracking-tight text-balance">
              See your resume the way the ATS does.
            </h1>
            <p className="mt-6 text-lg text-ink-soft max-w-[34rem] leading-relaxed">
              Upload your resume and the job description. Talent Scan scores the match, marks the skills you are missing, and tells you what to fix before you apply.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
              <button
                onClick={() => navigate("/register")}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-pen text-white rounded-md font-semibold text-[17px] hover:bg-pen-dark transition-colors"
              >
                Check my resume <FaArrowRight size={14} aria-hidden="true" />
              </button>
              <button
                onClick={() => navigate("/developer")}
                className="font-semibold underline underline-offset-4 decoration-rule hover:decoration-pen"
              >
                Meet the team
              </button>
            </div>
          </div>
          <MarkedResume />
        </section>

        {/* HOW IT WORKS */}
        <section id="how" className="bg-paper-deep border-y border-rule">
          <div className="max-w-6xl mx-auto px-6 py-20 lg:py-24 grid lg:grid-cols-[0.8fr_1.2fr] gap-12 lg:gap-20">
            <h2 className="font-display text-4xl lg:text-5xl font-bold leading-[1.08] tracking-tight text-balance">
              From upload to a fix list in one sitting.
            </h2>
            <ol className="divide-y divide-rule border-y border-rule">
              {steps.map((s, i) => (
                <li key={s.title} className="py-6 grid grid-cols-[2.25rem_1fr] gap-4">
                  <span className="font-display text-2xl font-bold text-pen leading-none pt-0.5">{i + 1}</span>
                  <div>
                    <h3 className="text-xl font-semibold">{s.title}</h3>
                    <p className="mt-1.5 text-ink-soft leading-relaxed max-w-[34rem]">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* WHAT YOU GET */}
        <section id="services" className="max-w-6xl mx-auto px-6 py-20 lg:py-24">
          <h2 className="font-display text-4xl lg:text-5xl font-bold leading-[1.08] tracking-tight max-w-2xl text-balance">
            What comes back after the scan.
          </h2>
          <dl className="mt-12 border-t border-ink">
            {outputs.map(([term, desc]) => (
              <div key={term} className="grid sm:grid-cols-[16rem_1fr] gap-x-10 gap-y-1 py-6 border-b border-rule">
                <dt className="font-display text-2xl font-bold">{term}</dt>
                <dd className="text-ink-soft leading-relaxed max-w-[38rem] sm:pt-1.5">{desc}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* TEAM */}
        <section id="team" className="bg-ink text-paper">
          <div className="max-w-6xl mx-auto px-6 py-20 lg:py-24 grid lg:grid-cols-[0.8fr_1.2fr] gap-12 lg:gap-20">
            <div>
              <h2 className="font-display text-4xl lg:text-5xl font-bold leading-[1.08] tracking-tight text-balance">
                {contactEmail ? "Get in touch with the people who built it." : "The people who built it."}
              </h2>
              {contactEmail && (
                <p className="mt-5 text-[#d6d0c4] max-w-sm leading-relaxed">
                  Questions, feedback or a bug to report? Write to us at{" "}
                  <a href={`mailto:${contactEmail}`} className="text-[#f0a79c] hover:text-white underline underline-offset-4 break-all">
                    {contactEmail}
                  </a>
                  .
                </p>
              )}
            </div>
            <ul className="border-t border-[#44403c]">
              {team.map((name) => (
                <li key={name} className="py-5 border-b border-[#44403c]">
                  <span className="font-display text-2xl font-bold">{name}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t border-rule">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-wrap justify-between gap-3 text-sm text-ink-soft">
          <p>© 2026 Talent Scan</p>
          <button onClick={() => navigate("/developer")} className="hover:text-ink underline underline-offset-4 decoration-rule">
            About the developers
          </button>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
