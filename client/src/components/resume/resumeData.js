/*
 * Turns GET /api/resume/prefill into the data the templates render.
 *
 * Text values are plain strings. A value that is unknown is a "missing" marker instead:
 * the templates show it as a highlighted placeholder that the user must fill in before
 * saving. Sections are lists of blocks: { kind: "title" | "bullet" | "text", text, dates }.
 * A block's text or dates may also be a list of parts mixing strings and missing markers.
 */

export const missing = (key, label, hint = "") => ({ missing: { key, label, hint } });
export const isMissing = (v) => Boolean(v && typeof v === "object" && v.missing);

const clean = (v) => (typeof v === "string" ? v.trim() : "");

const percent = (v) => (/^\d+(\.\d+)?$/.test(v) ? `${v}%` : v);

const HINTS = {
  summary: "Write 2–3 lines: who you are, the role you want, and your strongest skills.",
  experience:
    "Add your work experience or internships: role, company, dates and 2–3 results with numbers. No experience yet? Delete this section.",
  projects: "Add 1–3 projects: the name, the tech you used, and what it achieved (users, speed, accuracy).",
  education: "Add your degree, college, graduation year and CGPA.",
  skills: "List your skills in groups, for example: Languages: … Frameworks: … Tools: …",
};

/** College entry from the Account page. Any part that is blank is marked missing. */
const collegeFromAccount = (a) => {
  const degree = clean(a.degree);
  const branch = clean(a.branch);
  const college = clean(a.collegeName);
  const university = clean(a.university);
  const year = clean(a.passingYear);
  const gpa = clean(a.collegeGPA);
  if (!degree && !branch && !college && !university && !year && !gpa) return null;

  const title = [degree || missing("education.degree", "Degree"), branch ? `, ${branch}` : ""];
  const place = [
    college || university || missing("education.college", "College name"),
    college && university ? `, ${university}` : "",
    gpa ? ` · CGPA ${gpa}` : "",
  ];
  return [
    { kind: "title", text: title, dates: year || missing("education.year", "Graduation year") },
    { kind: "text", text: place },
  ];
};

/** Class XII and X rows (only shown by the Student template). */
const schoolFromAccount = (a) => {
  const rows = [];
  for (const [label, school, pct] of [
    ["Class XII", clean(a.school12), clean(a.percentage12)],
    ["Class X", clean(a.school10), clean(a.percentage10)],
  ]) {
    if (!school && !pct) continue;
    rows.push({
      kind: "text",
      text: [
        `${label} — `,
        school || missing(`education.${label}`, `${label} school name`),
        pct ? ` · ${percent(pct)}` : "",
      ],
    });
  }
  return rows;
};

const sameSkill = (a, b) => a.toLowerCase() === b.toLowerCase();

/** Skills: the resume's own skill lines, plus Account skills the resume does not mention. */
const buildSkills = (account, resume) => {
  const accountSkills = (account.skills || []).map(clean).filter(Boolean);
  const lines = resume?.sections?.skills || [];

  if (lines.length) {
    const written = lines.map((b) => String(b.text).toLowerCase()).join(" ");
    const extra = accountSkills.filter((s) => !written.includes(s.toLowerCase()));
    return extra.length ? [...lines, { kind: "text", text: `Other: ${extra.join(", ")}` }] : lines;
  }

  const all = [];
  for (const s of [...accountSkills, ...(resume?.skills || [])]) {
    if (!all.some((x) => sameSkill(x, s))) all.push(s);
  }
  return all.length ? [{ kind: "text", text: all.join(", ") }] : null;
};

/**
 * prefill: the JSON from /api/resume/prefill, or null if it could not be loaded.
 * Returns the template data plus `sources`, which says where each part came from.
 */
export const buildResumeData = (prefill) => {
  const account = prefill?.account || {};
  const resume = prefill?.resume || null;
  const sections = resume?.sections || {};
  const fromAccount = [];
  const fromResume = [];

  const pick = (label, accountValue, resumeValue) => {
    if (accountValue) {
      fromAccount.push(label);
      return accountValue;
    }
    if (resumeValue) {
      fromResume.push(label);
      return resumeValue;
    }
    return null;
  };
  const fromFile = (key, label) => {
    const blocks = sections[key];
    if (blocks?.length) {
      fromResume.push(label);
      return blocks;
    }
    return null;
  };

  const name = pick("name", clean(account.name), clean(resume?.name));
  // The resume's email is the one the user puts on applications; the login email is the fallback.
  const email = clean(resume?.email)
    ? pick("email", "", clean(resume.email))
    : pick("email", clean(account.email), "");
  const phone = pick("phone", "", clean(resume?.phone));
  const linkedin = pick("LinkedIn", "", clean(resume?.linkedin));
  const college = collegeFromAccount(account);
  const education = pick("education", college, sections.education?.length ? sections.education : null);
  const skills = buildSkills(account, resume);
  if (skills) (sections.skills?.length ? fromResume : fromAccount).push("skills");
  const interests = (account.hobbies || []).map(clean).filter(Boolean);
  if (interests.length) fromAccount.push("interests");

  return {
    name: name || missing("name", "Your full name"),
    contact: {
      email: email || missing("email", "Email address"),
      phone: phone || missing("phone", "Phone number"),
      linkedin: linkedin ? linkedin.replace(/^https?:\/\/(www\.)?/, "") : missing("linkedin", "LinkedIn profile"),
    },
    summary: fromFile("summary", "summary") || missing("summary", "Professional summary", HINTS.summary),
    experience: fromFile("experience", "experience") || missing("experience", "Work experience", HINTS.experience),
    projects: fromFile("projects", "projects") || missing("projects", "Projects", HINTS.projects),
    education: {
      college: education || missing("education", "Education", HINTS.education),
      school: schoolFromAccount(account),
    },
    skills: skills || missing("skills", "Skills", HINTS.skills),
    // Optional sections: shown only when there is something to show.
    certifications: fromFile("certifications", "certifications"),
    achievements: fromFile("achievements", "achievements"),
    interests: interests.length ? interests : null,
    sources: { account: fromAccount, resume: fromResume },
    resumeStatus: prefill?.resumeStatus || "none",
    resumeMessage: prefill?.resumeMessage || "",
  };
};
