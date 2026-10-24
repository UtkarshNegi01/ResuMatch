import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { LoginUser, clearAuthError } from '../store/auth-slice/Index.js';
import { useNavigate, useLocation, Link } from "react-router-dom";
import toast from "react-hot-toast";
import AuthShell, { Field, SubmitButton, FormError } from "../components/AuthShell";

const Login = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { isLoading, error, isAuthenticated } = useSelector(
    (state) => state.auth
  );

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const location = useLocation();
  // CheckAuth sends people here with the page they wanted; return them there after login.
  const destination = location.state?.from?.pathname || "/profile/dashboard";

  // Start clean: an error left over from the Register page must not show here.
  useEffect(() => {
    dispatch(clearAuthError());
  }, [dispatch]);

  // Already logged in (or just logged in): go on, without a toast on a plain visit.
  useEffect(() => {
    if (isAuthenticated) navigate(destination, { replace: true });
  }, [isAuthenticated, navigate, destination]);

  // Toasts come from the result of this submit, so each attempt gets its own message,
  // even when the same wrong password is tried twice.
  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await dispatch(LoginUser(formData));
    if (LoginUser.fulfilled.match(res)) toast.success("Logged in");
    else toast.error(res.payload?.message || "Login failed");
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to see your scans and run a new one."
      footer={
        <>
          New to Talent Scan?{" "}
          <Link to="/register" className="font-semibold text-pen hover:text-pen-dark underline underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <Field
          label="Email address"
          id="email"
          type="email"
          required
          autoComplete="email"
          placeholder="name@example.com"
          value={formData.email}
          onChange={handleChange}
        />
        <Field
          label="Password"
          id="password"
          type="password"
          required
          autoComplete="current-password"
          placeholder="Your password"
          value={formData.password}
          onChange={handleChange}
        />

        {error && <FormError>{error}</FormError>}

        <SubmitButton loading={isLoading} loadingText="Signing in...">
          Sign in
        </SubmitButton>
      </form>
    </AuthShell>
  );
};

export default Login;
