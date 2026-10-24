import { Navigate, useLocation } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { useEffect } from "react";
import { checkAuth } from "../store/auth-slice/Index.js";

const CheckAuth = ({ children }) => {
  const location = useLocation();
  const dispatch = useDispatch();

  const { isAuthenticated, isCheckingAuth } = useSelector(
    (state) => state.auth
  );

  // The login cookie is httpOnly, so the page cannot see it. Ask the server once per page
  // load (also covers a refresh). After a fresh login we are already authenticated.
  useEffect(() => {
    if (!isAuthenticated) dispatch(checkAuth());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  // ⏳ while checking auth → block UI
  if (isCheckingAuth) {
    // return <h2>Checking authentication...</h2>;
    return <div></div>;
  }

  // ❌ not logged in → redirect to login
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // ✅ logged in → allow access
  return children;
};

export default CheckAuth;