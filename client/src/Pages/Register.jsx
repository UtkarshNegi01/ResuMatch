import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RegisterUser, clearAuthError } from '../store/auth-slice/Index.js';
import { useNavigate, Link } from "react-router-dom";
import toast from "react-hot-toast";
import AuthShell, { Field, SubmitButton, FormError } from "../components/AuthShell";

const Register = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { isLoading, error } = useSelector((state) => state.auth);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });

  // Start clean: an error left over from the Login page must not show here.
  useEffect(() => {
    dispatch(clearAuthError());
  }, [dispatch]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await dispatch(RegisterUser(formData));
    if (RegisterUser.fulfilled.match(res)) {
      toast.success("Account created. Please log in.");
      navigate("/login");
    } else {
      toast.error(res.payload?.message || "Registration failed");
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="It takes a minute. Then upload a resume and see your score."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-pen hover:text-pen-dark underline underline-offset-4">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <Field
          label="Full name"
          id="name"
          type="text"
          required
          autoComplete="name"
          placeholder="Your name"
          value={formData.name}
          onChange={handleChange}
        />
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
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          hint="At least 8 characters."
          placeholder="Choose a password"
          value={formData.password}
          onChange={handleChange}
        />

        {error && <FormError>{error}</FormError>}

        <SubmitButton loading={isLoading} loadingText="Creating account...">
          Create account
        </SubmitButton>
      </form>
    </AuthShell>
  );
};

export default Register;
