import { FaArrowLeft, FaDownload } from "react-icons/fa";
import { useNavigate } from "react-router-dom";

const Developer = () => {
  const navigate = useNavigate();
  // Optional per person: batch, degree, resume (a PDF import). They only render when set.
  const developers = [
    {
      name: "Utkarsh Negi",
      skills: ["MongoDB", "Express", "React", "Node.js"],
    },
    {
      name: "Rahul Kumar",
      skills: ["React", "Tailwind CSS", "UI/UX"],
    },
    {
      name: "Tanishk Goswami",
      skills: ["Python", "NLP", "FastAPI"],
    },
    {
      name: "Tanishk Negi",
      skills: ["Python", "ML", "Data Science"],
    },
  ];

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-rule">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <button
            onClick={() => navigate("/")}
            className="inline-flex items-center gap-2 text-[15px] font-medium text-ink-soft hover:text-ink"
          >
            <FaArrowLeft size={12} aria-hidden="true" /> Back
          </button>
          <span className="font-display text-xl font-bold tracking-tight">Talent Scan</span>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-16 lg:py-24">
        <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05] max-w-3xl text-balance">
          The team behind Talent Scan.
        </h1>
        <p className="text-ink-soft text-lg mt-5 max-w-xl leading-relaxed">
          Four developers who built the resume scanner, the scoring engine and the editor.
        </p>

        <ul className="mt-14 border-t border-ink">
          {developers.map((dev) => (
            <li
              key={dev.name}
              className="grid md:grid-cols-[18rem_1fr_auto] gap-x-10 gap-y-3 items-center py-7 border-b border-rule"
            >
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold">{dev.name}</h2>
                {(dev.batch || dev.degree) && (
                  <p className="text-sm text-ink-soft mt-1">
                    {[dev.degree, dev.batch].filter(Boolean).join(" · ")}
                  </p>
                )}
              </div>

              <ul className="flex flex-wrap gap-2" aria-label={`${dev.name}'s skills`}>
                {dev.skills.map((skill) => (
                  <li key={skill} className="px-2.5 py-1 bg-white border border-rule rounded text-[13px] font-semibold">
                    {skill}
                  </li>
                ))}
              </ul>

              {dev.resume && (
                <a
                  href={dev.resume}
                  download
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-ink text-sm font-semibold hover:bg-ink hover:text-paper transition-colors"
                >
                  Download CV <FaDownload size={12} aria-hidden="true" />
                </a>
              )}
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
};

export default Developer;
