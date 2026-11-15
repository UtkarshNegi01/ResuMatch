import { useEffect, useState } from "react";
import axios from "axios";
import { FaEye } from "react-icons/fa";
import toast from "react-hot-toast"

// Defined outside the page component so inputs keep focus while typing
const InputField = ({ label, name, value, placeholder, type = "text", onChange }) => (
  <div>
    <label htmlFor={name} className="block text-sm font-semibold mb-1.5">
      {label}
    </label>
    <input
      id={name}
      type={type}
      name={name}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className="block w-full px-4 py-3 bg-white border border-rule rounded-md text-ink placeholder:text-[#8a8478] focus:outline-none focus:border-pen focus:ring-2 focus:ring-pen/20"
    />
  </div>
);

const SectionTitle = ({ title, note }) => (
  <div className="mb-6 pb-3 border-b border-ink">
    <h2 className="font-display text-2xl font-bold">{title}</h2>
    {note && <p className="text-sm text-ink-soft mt-1">{note}</p>}
  </div>
);

const Account = () => {
  const [formData, setFormData] = useState({
    studentName: "",
    university: "",
    collegeName: "",
    degree: "",
    branch: "",
    passingYear: "",
    collegeGPA: "",
    school10: "",
    percentage10: "",
    school12: "",
    percentage12: "",
    skills: "",
    hobbies: "",
  });

  const [resume, setResume] = useState(null);
  const [resumeName, setResumeName] = useState("");
  const [resumeUrl, setResumeUrl] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [justUploaded, setJustUploaded] = useState(false);


  // Fill the fields from the saved profile, if there is one.
  useEffect(() => {
    let ignore = false;
    (async () => {
      try {
        const res = await axios.get(`${import.meta.env.VITE_API_URL}/api/user/profileGet`);
        if (ignore) return;
        const profile = res.data.profile || {};
        setFormData({
          studentName: profile.studentName || "",
          university: profile.university || "",
          collegeName: profile.collegeName || "",
          degree: profile.degree || "",
          branch: profile.branch || "",
          passingYear: profile.passingYear || "",
          collegeGPA: profile.collegeGPA || "",
          school10: profile.school10 || "",
          percentage10: profile.percentage10 || "",
          school12: profile.school12 || "",
          percentage12: profile.percentage12 || "",
          skills: profile.skills?.join(", ") || "",
          hobbies: profile.hobbies?.join(", ") || "",
        });
        setResumeUrl(profile.resumeUrl || "");
      } catch (err) {
        console.log("Fetch Error:", err);
      }
    })();
    return () => {
      ignore = true;
    };
  }, []);

  // The file is private, so it is fetched with the login cookie and shown from memory.
  const openResume = async () => {
    const tab = window.open("", "_blank");
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/api/user/resume`, {
        responseType: "blob",
      });
      const url = URL.createObjectURL(res.data);
      if (tab) tab.location.href = url;
      else window.open(url, "_blank");
    } catch (err) {
      if (tab) tab.close();
      toast.error("Could not open your resume");
      console.log("Open resume error:", err);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const allowedTypes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    if (!allowedTypes.includes(file.type)) {
      alert("Only PDF or DOCX allowed!");
      return;
    }
    setResume(file);
    setResumeName(file.name);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsUpdating(true);
    try {
      const data = new FormData();
      Object.keys(formData).forEach((key) => data.append(key, formData[key]));
      if (resume) data.append("resume", resume);

      const res = await axios.put(
        `${import.meta.env.VITE_API_URL}/api/user/profile`,
        data // the browser sets the multipart header (with its boundary) itself
      );

      if (res.data?.profile?.resumeUrl) {
        setResumeUrl(res.data.profile.resumeUrl);
        setJustUploaded(true);
      }
      toast.success("Data Saved Successfully")
      setResume(null);
      setResumeName("");
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save your details")
      console.log("Update Error:", err);
    } finally {
      setIsUpdating(false);
    }
  };


  return (
    <div className="min-h-screen bg-paper text-ink px-6 pt-10 pb-20">
      <div className="max-w-4xl mx-auto">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight">Your profile</h1>
            <p className="text-ink-soft mt-3 text-lg">Your academic and personal details.</p>
          </div>

          {resumeUrl && (
            <button
              type="button"
              onClick={openResume}
              className="inline-flex items-center gap-2 px-5 py-3 font-semibold rounded-md border border-ink hover:bg-ink hover:text-paper transition-colors"
            >
              <FaEye aria-hidden="true" />
              {justUploaded ? "View uploaded resume" : "View current resume"}
            </button>
          )}
        </header>

        <form onSubmit={handleSubmit} className="space-y-14">
          <section>
            <SectionTitle title="Personal" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <InputField label="Student name" name="studentName" value={formData.studentName} placeholder="Your name" onChange={handleChange} />
              <InputField label="University" name="university" value={formData.university} placeholder="Your university" onChange={handleChange} />
            </div>
          </section>

          <section>
            <SectionTitle title="College" />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <InputField label="College name" name="collegeName" value={formData.collegeName} placeholder="Your college" onChange={handleChange} />
              <InputField label="Degree" name="degree" value={formData.degree} placeholder="e.g. B.Tech" onChange={handleChange} />
              <InputField label="Branch" name="branch" value={formData.branch} placeholder="e.g. Computer Science" onChange={handleChange} />
              <InputField label="Passing year" name="passingYear" value={formData.passingYear} placeholder="e.g. 2026" onChange={handleChange} />
              <InputField label="College GPA" name="collegeGPA" value={formData.collegeGPA} placeholder="e.g. 8.2" onChange={handleChange} />
            </div>
          </section>

          <section>
            <SectionTitle title="School" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <InputField label="10th school" name="school10" value={formData.school10} placeholder="School name" onChange={handleChange} />
              <InputField label="10th percentage" name="percentage10" value={formData.percentage10} placeholder="e.g. 88" onChange={handleChange} />
              <InputField label="12th school" name="school12" value={formData.school12} placeholder="School name" onChange={handleChange} />
              <InputField label="12th percentage" name="percentage12" value={formData.percentage12} placeholder="e.g. 85" onChange={handleChange} />
            </div>
          </section>

          <section>
            <SectionTitle title="Skills and interests" note="Separate items with commas." />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <InputField label="Technical skills" name="skills" value={formData.skills} placeholder="Python, SQL, React" onChange={handleChange} />
              <InputField label="Hobbies" name="hobbies" value={formData.hobbies} placeholder="Chess, football" onChange={handleChange} />
            </div>
          </section>

          <section>
            <SectionTitle title="Resume file" note="PDF only, up to 5 MB." />
            <div className="relative border-2 border-dashed border-[#bdb39d] hover:border-pen focus-within:border-pen bg-white/60 rounded-md px-6 py-10 text-center transition-colors">
              <input
                type="file"
                accept=".pdf"
                onChange={handleFileChange}
                aria-label="Upload resume"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              {resumeName ? (
                <p className="font-semibold break-all">{resumeName}</p>
              ) : (
                <p className="font-semibold">Drop your PDF here, or click to choose</p>
              )}
            </div>
          </section>

          <div className="flex items-center gap-5">
            <button
              type="submit"
              disabled={isUpdating}
              className="inline-flex items-center justify-center gap-3 px-8 py-3.5 bg-pen text-white rounded-md font-semibold hover:bg-pen-dark transition-colors disabled:opacity-70"
            >
              {isUpdating ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" aria-hidden="true" />
                  Saving...
                </>
              ) : (
                "Save changes"
              )}
            </button>
            {showSuccess && <p role="status" className="font-semibold text-ink">Saved.</p>}
          </div>
        </form>
      </div>
    </div>
  );
};

export default Account;
