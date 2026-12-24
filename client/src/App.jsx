import { useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  useParams,
} from "react-router-dom";
import "bootstrap/dist/css/bootstrap.min.css";
import Catalog from "./pages/Catalog";
import RequestForm from "./pages/RequestForm";
import InvitationView from "./pages/InvitationView";
import Dashboard from "./pages/Dashboard";
import HostPanel from "./pages/HostPanel";

function DashboardRoute() {
  const location = useLocation();
  return <Dashboard key={`${location.search}${location.hash}`} />;
}

function HostPanelRoute() {
  const { slug } = useParams();
  const location = useLocation();
  return <HostPanel key={`${slug}${location.search}${location.hash}`} />;
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname, hash]);

  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Catalog />} />
        <Route path="/solicitar" element={<RequestForm />} />
        <Route path="/dashboard" element={<DashboardRoute />} />
        <Route path="/panel/:slug" element={<HostPanelRoute />} />
        <Route path="/:slug" element={<InvitationView />} />
      </Routes>
    </BrowserRouter>
  );
}