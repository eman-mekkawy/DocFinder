import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { TrendingUp, Activity, RefreshCw } from "lucide-react";
import { dashboardApi } from "../../services/adminApi";
import { hasAdminPermission } from "../../utils/adminPermissions";
import { getStoredUser } from "../../utils/patientAuth";
import "../../styles/admin.css";

const QUICK_MODULES = [
  {
    id: "clinics",
    title: "Manage Clinics",
    subtitle: "Approve clinic submissions and manage branches",
    route: "/admin/clinics",
    permission: "manage_clinics",
  },
  {
    id: "doctors",
    title: "Doctor Approvals",
    subtitle: "Verify submitted doctor credentials",
    route: "/admin/doctors",
    permission: "manage_doctors",
  },
  {
    id: "appointments",
    title: "Appointments Queue",
    subtitle: "Monitor daily bookings and queue status",
    route: "/admin/appointments",
    permission: "manage_appointments",
  },
];

function formatNumber(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return "0";
  return parsed.toLocaleString("en-US");
}

function formatCurrency(value) {
  return `${formatNumber(value)} EGP`;
}

function buildKpis(stats) {
  const totals = stats?.totals || {};
  const appointments = stats?.appointments || {};
  const trends = stats?.trends || {};
  const revenue = stats?.revenue;

  return [
    {
      id: "patients",
      label: "Total Patients",
      value: formatNumber(totals.patients),
      trend: `+${formatNumber(trends.newPatients)} new in last 30 days`,
      targetRoute: "/admin/patients",
    },
    {
      id: "doctors",
      label: "Active Doctors",
      value: formatNumber(totals.activeDoctors),
      trend:
        Number(totals.pendingDoctors) > 0
          ? `${formatNumber(totals.pendingDoctors)} pending approval`
          : "All doctor profiles approved",
      targetRoute: "/admin/doctors",
    },
    {
      id: "appointments",
      label: "Daily Appointments",
      value: formatNumber(appointments.today),
      trend: `${formatNumber(appointments.thisWeek)} this week · ${formatNumber(
        appointments.total
      )} all time`,
      targetRoute: "/admin/appointments",
    },
    {
      id: "revenue",
      label: "Total Revenue",
      value: revenue ? formatCurrency(revenue.total) : "Restricted",
      trend: revenue
        ? `${formatNumber(appointments.confirmed)} confirmed appointments`
        : "Analytics permission required",
      targetRoute: "/admin/analytics",
    },
  ];
}

export default function AdminDashboard() {
  const [searchTerm, setSearchTerm] = useState("");
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const user = getStoredUser();

  const loadStats = () => {
    setLoading(true);
    setError("");
    dashboardApi
      .getStats()
      .then((data) => setStats(data))
      .catch((err) => {
        setStats(null);
        setError(err.message || "Could not load dashboard statistics");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;

    dashboardApi
      .getStats()
      .then((data) => {
        if (active) setStats(data);
      })
      .catch((err) => {
        if (active) setError(err.message || "Could not load dashboard statistics");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const kpis = useMemo(() => buildKpis(stats), [stats]);

  const visibleQuickModules = QUICK_MODULES.filter(
    (mod) => !mod.permission || hasAdminPermission(user, mod.permission)
  );

  const filteredKpis = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return kpis;
    return kpis.filter(
      (item) =>
        item.label.toLowerCase().includes(query) ||
        item.value.toLowerCase().includes(query) ||
        item.trend.toLowerCase().includes(query)
    );
  }, [kpis, searchTerm]);

  const weeklyActivity = Array.isArray(stats?.weeklyActivity)
    ? stats.weeklyActivity
    : [];
  const weeklyMax = weeklyActivity.reduce(
    (max, day) => Math.max(max, Number(day.count) || 0),
    0
  );

  return (
    <section>
      <header className="admin-overview-header">
        <div>
          <h1 className="admin-overview-title">Overview Dashboard</h1>
          <p className="admin-overview-subtitle">
            Welcome back, Administrator. Here is what&apos;s happening today.
          </p>
        </div>

        <div className="admin-header-controls">
          <input
            type="text"
            placeholder="Search metrics..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="admin-search-input"
          />
          <button
            type="button"
            className="admin-action-btn"
            onClick={loadStats}
            disabled={loading}
            title="Refresh statistics"
          >
            <RefreshCw size={15} className={loading ? "admin-spin" : ""} />
          </button>
          <div className="admin-avatar-badge">AD</div>
        </div>
      </header>

      {error && (
        <div className="alert alert-warning py-2 px-3 rounded-3 mb-4">
          {error}
        </div>
      )}

      {hasAdminPermission(user, "manage_clinics") &&
      Number(stats?.totals?.pendingClinics) > 0 ? (
        <div className="alert alert-warning py-2 px-3 rounded-3 mb-4 d-flex justify-content-between align-items-center gap-3 flex-wrap">
          <span>
            <strong>
              {formatNumber(stats.totals.pendingClinics)} clinic
              {Number(stats.totals.pendingClinics) === 1 ? "" : "s"} pending approval.
            </strong>{" "}
            Review submitted clinic profiles before they appear on DocFinder.
          </span>
          <button
            type="button"
            className="btn btn-teal btn-sm px-3 py-2"
            onClick={() => navigate("/admin/clinics")}
          >
            Review clinics
          </button>
        </div>
      ) : null}

      <div className="row g-4 mb-4">
        {filteredKpis.map((kpi) => (
          <div key={kpi.id} className="col-sm-6 col-xl-3">
            <div
              className="admin-kpi-card"
              onClick={() => navigate(kpi.targetRoute)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") navigate(kpi.targetRoute);
              }}
            >
              <span className="admin-kpi-label">{kpi.label}</span>
              <h2 className="admin-kpi-value">
                {loading && !stats ? "..." : kpi.value}
              </h2>
              <span className="admin-kpi-trend">
                <TrendingUp size={15} />
                {loading && !stats ? "Loading live data" : kpi.trend}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="row g-4">
        <div className="col-lg-8">
          <div className="admin-panel-card">
            <div className="admin-panel-header">
              <h2 className="admin-panel-title">Appointments Overview</h2>
              <span className="admin-period-badge">This Week</span>
            </div>
            {weeklyActivity.length > 0 ? (
              <div className="admin-chart-bars">
                {weeklyActivity.map((day) => {
                  const count = Number(day.count) || 0;
                  const height = weeklyMax > 0 ? Math.max(6, Math.round((count / weeklyMax) * 100)) : 6;
                  return (
                    <div className="admin-chart-column" key={day.date}>
                      <span className="admin-chart-count">{count}</span>
                      <div className="admin-chart-track">
                        <div
                          className="admin-chart-fill"
                          style={{ height: `${height}%` }}
                        />
                      </div>
                      <span className="admin-chart-label">{day.label}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="admin-chart-placeholder">
                <Activity size={32} className="admin-chart-icon" />
                <div className="fw-semibold">Weekly Appointments Activity</div>
                <div className="small">
                  No appointment activity recorded in the last 7 days yet.
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-4">
          <div className="admin-panel-card">
            <div className="admin-panel-header">
              <h2 className="admin-panel-title">Quick Actions</h2>
            </div>
            <div className="admin-quick-list">
              {visibleQuickModules.map((mod) => (
                <div key={mod.id} className="admin-quick-item">
                  <div>
                    <div className="admin-quick-name">{mod.title}</div>
                    <div className="admin-quick-meta">{mod.subtitle}</div>
                  </div>
                  <button
                    type="button"
                    className="admin-action-btn"
                    onClick={() => navigate(mod.route)}
                  >
                    Open
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
