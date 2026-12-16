import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./contexts/useAuth.js";
import LoginPage from "./pages/LoginPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import OverviewPage from "./pages/OverviewPage.jsx";
import ResidentBillsPage from "./pages/ResidentBillsPage.jsx";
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

function resolveReturnTarget(from) {
  if (!from) return "/";
  if (typeof from === "string") return from.startsWith("/") ? from : "/";
  const path = `${from.pathname || "/"}${from.search || ""}`;
  return path.startsWith("/") && !path.startsWith("/login") ? path : "/";
}

function GuestOnly({ children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <p className="muted">Đang tải…</p>;
  if (user) return <Navigate to={resolveReturnTarget(location.state?.from)} replace />;
  return children;
}

function RequireAuth({ children }) {
  const { user, ready, bootError, retryBoot, logout } = useAuth();
  const location = useLocation();
  if (!ready) return <p className="muted">Đang tải…</p>;
  if (!user && bootError) {
    return (
      <div style={{ maxWidth: 460, margin: "64px auto", padding: "0 16px" }}>
        <div className="panel">
          <h2>Không thể kết nối máy chủ</h2>
          <p className="error" role="alert">
            {bootError}
          </p>
          <div className="row-actions" style={{ marginTop: "var(--space-4)" }}>
            <button type="button" onClick={retryBoot}>
              Thử lại
            </button>
            <button type="button" className="secondary" onClick={logout}>
              Đăng nhập lại
            </button>
          </div>
        </div>
      </div>
    );
  }
  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }
  if (user.mustChangePassword && location.pathname !== "/profile") {
    return <Navigate to="/profile" replace />;
  }
  return children;
}

function RequireStaff({ children, roles }) {
  const { user, ready } = useAuth();
  if (!ready) return <p className="muted">Đang tải…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "RESIDENT") return <Navigate to="/" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function HomeSwitch() {
  const { user } = useAuth();
  if (user.role === "RESIDENT") return <ResidentHomePage />;
  return <OverviewPage />;
}

function RequireResident({ children }) {
  const { user } = useAuth();
  if (user.role !== "RESIDENT") return <Navigate to="/billing" replace />;
  return children;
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
          path="/apartments"
          element={
            <RequireStaff>
              <HomePage />
            </RequireStaff>
          }
        />
        <Route
          path="/my-bills"
          element={
            <RequireResident>
              <ResidentBillsPage />
            </RequireResident>
          }
        />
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
            <RequireStaff roles={["ADMIN", "BQT"]}>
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
