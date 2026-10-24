import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { resetTokenAndCredentials, LogoutUser } from "../store/auth-slice/Index";

import {
  FaUserCircle,
  FaSignOutAlt,
  FaBars,
  FaTimes,
  FaHistory,
} from "react-icons/fa";
import toast from 'react-hot-toast'
const Navbar = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const handleLogout = async () => {
    await dispatch(LogoutUser()); // the server clears the httpOnly cookie
    dispatch(resetTokenAndCredentials());
    toast.success("Logged Out Successfully")
    navigate("/login");
  };

  // 🔥 USER INITIAL (fallback safe)
  const { user } = useSelector((state) => state.auth);
  const userInitial = user?.name ? user.name.charAt(0).toUpperCase() : "U";

  const navLinks = [
    { name: "Dashboard", path: "/profile/dashboard" },
    { name: "Templates", path: "/profile/templates" },
    // { name: "Account", path: "/profile/my-account", icon: <FaUserCircle /> },
  ];

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="fixed top-0 w-full z-[100] bg-paper border-b border-rule px-6" aria-label="Main">
      <div className="max-w-6xl mx-auto h-16 flex items-center justify-between">

        {/* Logo */}
        <Link to="/" className="font-display text-xl font-bold tracking-tight text-ink">
          Talent Scan
        </Link>

        {/* Desktop */}
        <div className="hidden md:flex items-center gap-8">
          {navLinks.map((link) => (
            <Link
              key={link.name}
              to={link.path}
              aria-current={isActive(link.path) ? "page" : undefined}
              className={`flex items-center gap-2 py-1 text-[15px] font-semibold border-b-2 transition-colors ${
                isActive(link.path)
                  ? "text-ink border-pen"
                  : "text-ink-soft border-transparent hover:text-ink"
              }`}
            >
              {link.name}
            </Link>
          ))}

          {/* User menu */}
          <div className="relative">
            <button
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              aria-haspopup="menu"
              aria-expanded={isProfileOpen}
              aria-label="Account menu"
              className="w-10 h-10 bg-ink text-paper rounded-full flex items-center justify-center font-semibold hover:bg-pen transition-colors"
            >
              {userInitial}
            </button>

            {isProfileOpen && (
              <div role="menu" className="absolute right-0 mt-3 w-48 bg-white rounded-md border border-rule p-1.5 z-50" style={{ boxShadow: "0 10px 24px -8px rgba(28,25,23,.25)" }}>
                <Link
                  to="/profile/my-history"
                  role="menuitem"
                  onClick={() => setIsProfileOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 rounded text-sm font-medium text-ink hover:bg-paper"
                >
                  <FaHistory aria-hidden="true" /> History
                </Link>

                <Link
                  to="/profile/my-account"
                  role="menuitem"
                  onClick={() => setIsProfileOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 rounded text-sm font-medium text-ink hover:bg-paper"
                >
                  <FaUserCircle aria-hidden="true" /> Account
                </Link>

                <button
                  onClick={handleLogout}
                  role="menuitem"
                  className="w-full flex items-center gap-2 px-3 py-2 rounded text-sm font-medium text-pen-dark hover:bg-[#f8e3df]"
                >
                  <FaSignOutAlt aria-hidden="true" /> Log out
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Toggle */}
        <button
          className="md:hidden p-2 text-ink"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          aria-label={isMenuOpen ? "Close menu" : "Open menu"}
          aria-expanded={isMenuOpen}
        >
          {isMenuOpen ? <FaTimes size={22} /> : <FaBars size={22} />}
        </button>
      </div>

      {/* Mobile Drawer */}
      <div
        className={`md:hidden absolute top-full left-0 w-full bg-paper border-b border-rule transition-all ${
          isMenuOpen ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
        } overflow-hidden`}
      >
        <div className="flex flex-col p-4 gap-1">
          {navLinks.map((link) => (
            <Link
              key={link.name}
              to={link.path}
              onClick={() => setIsMenuOpen(false)}
              className={`flex items-center gap-3 px-3 py-3 rounded font-semibold ${
                isActive(link.path) ? "text-pen" : "text-ink hover:bg-paper-deep"
              }`}
            >
              {link.name}
            </Link>
          ))}

          <Link
            to="/profile/my-history"
            onClick={() => setIsMenuOpen(false)}
            className="flex items-center gap-3 px-3 py-3 rounded text-ink hover:bg-paper-deep font-semibold"
          >
            History
          </Link>

          <button
            onClick={handleLogout}
            className="text-left px-3 py-3 rounded text-pen-dark font-semibold hover:bg-[#f8e3df]"
          >
            Log out
          </button>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
