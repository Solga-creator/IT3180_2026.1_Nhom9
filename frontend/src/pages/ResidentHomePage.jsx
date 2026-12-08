import ResidentBillingPanel from "../components/billing/ResidentBillingPanel.jsx";
import { useEffect, useState } from "react";
import { api } from "../services/api.js";
import { useAuth } from "../contexts/useAuth.js";
import { RoomBadge } from "../components/ui/RoomBadge.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";

function formatDateVN(isoDate) {
  if (!isoDate) return "—";
  const parts = String(isoDate).slice(0, 10).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatRangeVN(startDate, endDate) {
  if (!startDate) return "";
  return endDate
    ? `${formatDateVN(startDate)} – ${formatDateVN(endDate)}`
    : `Từ ${formatDateVN(startDate)}`;
}

export default function ResidentHomePage() {
  const { user } = useAuth();
  const [residence, setResidence] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api("/api/auth/residence")
      .then((data) => {
        if (active) setResidence(data.residence);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Căn hộ của tôi</h1>
          <p className="page-subtitle">
            Thông tin hộ khẩu, thành viên cư trú và nghĩa vụ tài chính của căn
            hộ.
          </p>
        </div>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {residence && (
        <>
          <div
            className="surface-card"
            style={{ marginBottom: "var(--space-6)" }}
          >
            <div
              className="row-actions"
              style={{
                justifyContent: "space-between",
                marginBottom: "var(--space-4)",
              }}
            >
              <div className="row-actions">
                <RoomBadge roomNumber={residence.roomNumber} />
                <h2 style={{ margin: 0 }}>Thẻ thông tin căn hộ</h2>
              </div>
              <StatusBadge status={residence.currentStatus || "Thường trú"} />
            </div>

            <div className="kpi-grid" style={{ margin: 0 }}>
              <div className="kpi-card">
                <span className="kpi-label">Diện tích</span>
                <span className="kpi-value">
                  {residence.area ? `${residence.area} m²` : "—"}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Chủ hộ</span>
                <span
                  className="kpi-value"
                  style={{ fontFamily: "var(--font-sans)", fontSize: "1.05rem" }}
                >
                  {residence.headName || residence.fullName || user.fullName}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Nhân khẩu đang cư trú</span>
                <span className="kpi-value">{residence.memberCount || 1}</span>
              </div>
            </div>

            <p
              className="muted"
              style={{ marginTop: "var(--space-4)", marginBottom: 0 }}
            >
              Hồ sơ đăng nhập:{" "}
              <strong>{residence.fullName || user.fullName}</strong> (
              {residence.relationship || "Thành viên"})
            </p>
          </div>

          {Array.isArray(residence.members) && residence.members.length > 0 && (
            <>
              <h2>Thành viên đang cư trú trong hộ</h2>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Họ và tên</th>
                      <th>Quan hệ với chủ hộ</th>
                      <th>Tình trạng cư trú</th>
                    </tr>
                  </thead>
                  <tbody>
                    {residence.members.map((member) => (
                      <tr key={member.id}>
                        <td>
                          <strong>{member.fullName}</strong>
                        </td>
                        <td>{member.relationship}</td>
                        <td>
                          <div style={{ display: "grid", gap: "var(--space-1)" }}>
                            <div>
                              <StatusBadge status={member.currentStatus} />
                            </div>
                            {member.statusStartDate && (
                              <small className="mono">
                                {formatRangeVN(
                                  member.statusStartDate,
                                  member.statusEndDate,
                                )}
                              </small>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <details style={{ marginTop: "var(--space-5)" }}>
                <summary style={{ cursor: "pointer" }}>
                  <strong>
                    Xem chi tiết hồ sơ hành chính & lịch sử biến động cư trú của
                    hộ
                  </strong>
                </summary>
                <div
                  className="table-scroll"
                  style={{ marginTop: "var(--space-3)" }}
                >
                  <table>
                    <thead>
                      <tr>
                        <th>Họ và tên</th>
                        <th>Ngày sinh</th>
                        <th>Số CCCD (đã bảo mật)</th>
                        <th>Quan hệ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {residence.members.map((member) => (
                        <tr key={member.id}>
                          <td>{member.fullName}</td>
                          <td className="mono">
                            {formatDateVN(member.birthDate)}
                          </td>
                          <td className="mono">{member.cccd || "—"}</td>
                          <td>{member.relationship}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {Array.isArray(residence.residencyHistory) &&
                  residence.residencyHistory.length > 0 && (
                    <div style={{ marginTop: "var(--space-5)" }}>
                      <h3>Lịch sử biến động cư trú của hộ</h3>
                      <div className="table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>Thành viên</th>
                              <th>Trạng thái</th>
                              <th>Thời gian hiệu lực</th>
                            </tr>
                          </thead>
                          <tbody>
                            {residence.residencyHistory.map((item) => (
                              <tr key={item.id}>
                                <td>{item.residentName}</td>
                                <td>
                                  <StatusBadge status={item.status} />
                                </td>
                                <td className="mono">
                                  {formatRangeVN(item.startDate, item.endDate)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
              </details>
            </>
          )}
        </>
      )}

      <ResidentBillingPanel />
    </section>
  );
}
