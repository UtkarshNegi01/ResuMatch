import { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { FaCheckCircle, FaCircleNotch } from "react-icons/fa";

const inputClass =
  "block w-full px-4 py-3 bg-white border border-rule rounded-md text-base text-ink placeholder:text-[#8a8478] focus:outline-none focus:border-pen focus:ring-2 focus:ring-pen/20";

const Dashboard = () => {
  const [resume, setResume] = useState(null);
  const [resumeName, setResumeName] = useState("");
  const [jobDesc, setJobDesc] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  // Logic unchanged
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setResume(file);
      setResumeName(file.name);
    }
  };

  const handleAnalyze = async () => {
    if (!resume || !jobDesc || !jobTitle) {
      alert("Please upload resume, job description & job title");
      return;
    }

    try {
      setLoading(true);
      const formData = new FormData();
      formData.append("resume", resume);
      formData.append("job_description", jobDesc);
      formData.append("job_title", jobTitle);

      const res = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/process/analyze`,
        formData // the browser sets the multipart header (with its boundary) itself
      );

      const analysisId = res.data.analysisId;
      navigate(`/profile/my-result/${analysisId}`);
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.error || "Analysis failed. Check backend connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper text-ink px-6 pt-10 pb-20">
      <div className="max-w-5xl mx-auto">
        <header className="max-w-2xl">
          <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight leading-[1.08] text-balance">
            Check your resume against a job.
          </h1>
          <p className="text-ink-soft text-lg mt-4 leading-relaxed">
            Upload a PDF and paste the job description. You get an ATS score and a list of what to add.
          </p>
        </header>

        <div className="mt-12 grid lg:grid-cols-2 gap-x-14 gap-y-12 border-t border-ink pt-10">
          {/* 1. Resume */}
          <section aria-labelledby="step-resume">
            <h2 id="step-resume" className="font-display text-2xl font-bold">
              <span className="text-pen mr-3">1</span>Your resume
            </h2>

            <div className="relative mt-5 border-2 border-dashed border-[#bdb39d] hover:border-pen focus-within:border-pen bg-white/60 rounded-md px-6 py-12 text-center transition-colors">
              <input
                type="file"
                accept=".pdf"
                onChange={handleFileChange}
                aria-label="Upload resume as PDF"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              {!resumeName ? (
                <div>
                  <p className="font-semibold text-lg">Drop your PDF here, or click to choose</p>
                  <p className="text-sm text-ink-soft mt-1.5">PDF only, up to 5 MB</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <p className="flex items-center gap-2 font-semibold text-lg break-all">
                    <FaCheckCircle className="text-pen shrink-0" aria-hidden="true" /> {resumeName}
                  </p>
                  <p className="text-sm text-ink-soft underline underline-offset-4">Click to choose a different file</p>
                </div>
              )}
            </div>
          </section>

          {/* 2. Job */}
          <section aria-labelledby="step-job">
            <h2 id="step-job" className="font-display text-2xl font-bold">
              <span className="text-pen mr-3">2</span>The job
            </h2>

            <div className="mt-5 space-y-5">
              <div>
                <label htmlFor="job-title" className="block text-sm font-semibold mb-1.5">Job title</label>
                <input
                  id="job-title"
                  type="text"
                  placeholder="e.g. Software Engineer"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="job-desc" className="block text-sm font-semibold mb-1.5">Job description</label>
                <textarea
                  id="job-desc"
                  value={jobDesc}
                  onChange={(e) => setJobDesc(e.target.value)}
                  placeholder="Paste the full job requirements here"
                  className={`${inputClass} h-44 resize-none leading-relaxed`}
                />
              </div>
            </div>
          </section>
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-3">
          <button
            onClick={handleAnalyze}
            disabled={loading}
            className="inline-flex items-center justify-center gap-3 px-8 py-4 bg-pen text-white rounded-md font-semibold text-lg hover:bg-pen-dark transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <FaCircleNotch className="animate-spin" aria-hidden="true" />
                Scanning your resume...
              </>
            ) : (
              "Scan my resume"
            )}
          </button>
          <p className="text-sm text-ink-soft">The first scan can take a little longer while the model loads.</p>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
