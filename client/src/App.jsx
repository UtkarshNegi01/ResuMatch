import { Routes, Route } from "react-router-dom";

import LandingPage from "./Pages/LandingPage";
import Login from "./Pages/Login";
import Register from "./Pages/Register";
import Dashboard from "./Pages/Dashboard";
import Profile from "./Pages/Profile";
import Account from "./Pages/Account";
import CheckAuth from "./components/CheckAuth";
import Developer from "./Pages/Developer.jsx";
import ResumeEditor from "./components/ResumeEditor.jsx";
import AnalysisHistory from "./Pages/AnalysisHistory.jsx";
import Result from "./Pages/Result.jsx";
import Template from "./Pages/Template.jsx";
import {Toaster} from "react-hot-toast"
const App = () => {
  return (<>
    <Toaster position="top-right" reverseOrder={false} />
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/developer" element={<Developer />} />

      {/* ✅ PROFILE LAYOUT */}
      <Route
        path="/profile"
        element={
          <CheckAuth>
            <Profile />
          </CheckAuth>
        }
      >
        {/* ✅ NESTED ROUTES */}
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="my-history" element={<AnalysisHistory />} />
        <Route path="my-result/:id" element={<Result />} />
        <Route path="my-account" element={<Account />} />
        <Route path="templates" element={<Template />} />
        <Route path="templates/my-editor" element={<ResumeEditor />} />
      </Route>
    </Routes>
    </>
  );
};

export default App;
