import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./contexts/useAuth.js";
import LoginPage from "./pages/LoginPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import IssueAccountPage from "./pages/IssueAccountPage.jsx";
import AppLayout from "./layouts/AppLayout.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import ResidentsPage from "./pages/ResidentsPage.jsx";
import ResidentHomePage from "./pages/ResidentHomePage.jsx";
import IssueResidentAccountPage from "./pages/IssueResidentAccountPage.jsx";
import FeeRatesAndCampaignsPage from "./pages/FeeRatesAndCampaignsPage.jsx";
import BillingAndDebtPage from "./pages/BillingAndDebtPage.jsx";
import PaymentsAndContributionsPage from "./pages/PaymentsAndContributionsPage.jsx";
import ReportsAndHistoryPage from "./pages/ReportsAndHistoryPage.jsx";
import AuditLogsPage from "./pages/AuditLogsPage.jsx";

function GuestOnly({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <p className="muted">Đang tải…</p>;
  if (user) return <Navigate to="/" replace />;
  return children;
}

function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <p className="muted">Đang tải…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword && location.pathname !== "/profile") {
    return <Navigate to="/profile" replace />;
  }
  return children;
}

function RequireStaff({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <p className="muted">Đang tải…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "RESIDENT") return <Navigate to="/" replace />;
  return children;
}

function HomeSwitch() {
  const { user } = useAuth();
  if (user.role === "RESIDENT") return <ResidentHomePage />;
  return <HomePage />;
}

function RequireAdmin({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <p className="muted">Đang tải…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "ADMIN") return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        }
      />
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<HomeSwitch />} />
        <Route
          path="/residents"
          element={
            <RequireStaff>
              <ResidentsPage />
            </RequireStaff>
          }
        />
        <Route
          path="/fees-campaigns"
          element={
            <RequireStaff>
              <FeeRatesAndCampaignsPage />
            </RequireStaff>
          }
        />
        <Route
          path="/billing"
          element={
            <RequireStaff>
              <BillingAndDebtPage />
            </RequireStaff>
          }
        />
        <Route
          path="/payments"
          element={
            <RequireStaff>
              <PaymentsAndContributionsPage />
            </RequireStaff>
          }
        />
        <Route
          path="/reports"
          element={
            <RequireStaff>
              <ReportsAndHistoryPage />
            </RequireStaff>
          }
        />
        <Route
          path="/resident-accounts"
          element={
            <RequireStaff>
              <IssueResidentAccountPage />
            </RequireStaff>
          }
        />
        <Route path="/profile" element={<ProfilePage />} />
        <Route
          path="/accounts"
          element={
            <RequireAdmin>
              <IssueAccountPage />
            </RequireAdmin>
          }
        />
        <Route
          path="/audit-logs"
          element={
            <RequireAdmin>
              <AuditLogsPage />
            </RequireAdmin>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
