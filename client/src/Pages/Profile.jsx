import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Navbar from "../components/Navbar";

const Profile = () => {
  const { pathname } = useLocation();

  // Start each page at the top. <body> is this app's scroll container (index.css sets
  // html, body { height: 100% }), so the router's navigation alone keeps the old position.
  useEffect(() => {
    // "instant": index.css turns on smooth scrolling, which would animate the jump.
    document.body.scrollTo({ top: 0, behavior: "instant" });
    document.documentElement.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  return (
    <div className="pt-16">
      <Navbar />
      <Outlet />
    </div>
  );
};

export default Profile;
