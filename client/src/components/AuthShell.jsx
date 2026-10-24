import { Link } from "react-router-dom";
import { FaArrowLeft } from "react-icons/fa";

/* Shared layout for Login and Register: a quiet form beside a red-pen margin note. */
export const Field = ({ label, id, hint, ...props }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-semibold mb-1.5">
      {label}
    </label>
    <input
      id={id}
      name={id}
      aria-describedby={hint ? `${id}-hint` : undefined}
      {...props}
      className="block w-full px-4 py-3 bg-white border border-rule rounded-md text-base text-ink placeholder:text-[#8a8478] focus:outline-none focus:border-pen focus:ring-2 focus:ring-pen/20"
    />
    {hint && (
      <p id={`${id}-hint`} className="mt-1.5 text-sm text-ink-soft">
        {hint}
      </p>
    )}
  </div>
);

export const SubmitButton = ({ loading, loadingText, children }) => (
  <button
    type="submit"
    disabled={loading}
    className="w-full py-3.5 bg-pen text-white font-semibold rounded-md hover:bg-pen-dark transition-colors disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-3"
  >
    {loading ? (
      <>
        <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" aria-hidden="true" />
        {loadingText}
      </>
    ) : (
      children
    )}
  </button>
);

export const FormError = ({ children }) => (
  <p role="alert" className="text-sm font-medium text-pen-dark bg-[#f8e3df] border border-[#e4b4ac] rounded-md px-4 py-3">
    {children}
  </p>
);

const AuthShell = ({ title, subtitle, children, footer }) => (
  <div className="min-h-screen bg-paper text-ink grid lg:grid-cols-[1fr_1.1fr]">
    {/* Margin-note panel */}
    <aside className="hidden lg:flex flex-col justify-between bg-ink text-paper p-14">
      <Link to="/" className="font-display text-2xl font-bold tracking-tight">Talent Scan</Link>
      <div>
        <p className="font-display text-4xl font-bold leading-[1.1] text-balance max-w-md">
          Know what the recruiter&apos;s software sees before you apply.
        </p>
        <p className="font-display italic text-[#f0a79c] text-xl mt-6 -rotate-1">
          missing: Docker, AWS
        </p>
      </div>
      <p className="text-sm text-[#b9b2a4]">Upload a resume. Paste a job. Get a fix list.</p>
    </aside>

    <main className="flex flex-col justify-center px-6 py-12 sm:px-12">
      <div className="w-full max-w-md mx-auto">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-ink-soft hover:text-ink mb-10">
          <FaArrowLeft size={12} aria-hidden="true" /> Back to home
        </Link>
        <h1 className="font-display text-4xl font-bold tracking-tight">{title}</h1>
        <p className="text-ink-soft mt-2 mb-8">{subtitle}</p>
        {children}
        <p className="mt-8 pt-6 border-t border-rule text-[15px] text-ink-soft">{footer}</p>
      </div>
    </main>
  </div>
);

export default AuthShell;
