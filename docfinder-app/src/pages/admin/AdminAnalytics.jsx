import { useState } from "react";
import { Download, TrendingUp, CheckCircle, Star, BarChart3 } from "lucide-react";
import "../../styles/admin.css";

const ANALYTICS_BY_PERIOD = {
  "This Quarter": {
    growth: "+28.5%",
    growthNote: "Compared to last quarter",
    consultations: "98.2%",
    consultationsNote: "High satisfaction rate",
    rating: "4.9 / 5.0",
    ratingNote: "Based on 12,400 reviews",
    clinics: [
      { name: "Al Noor Medical Clinic", bookings: 4820, completion: "98.6%" },
      { name: "Al Shifa Specialist Clinic", bookings: 3910, completion: "97.9%" },
      { name: "Al Hayat Medical Center", bookings: 3670, completion: "98.1%" },
    ],
  },
  "This Month": {
    growth: "+14.2%",
    growthNote: "Compared to last month",
    consultations: "97.8%",
    consultationsNote: "Steady queue flow",
    rating: "4.8 / 5.0",
    ratingNote: "Based on 4,150 reviews",
    clinics: [
      { name: "Al Noor Medical Clinic", bookings: 1640, completion: "98.2%" },
      { name: "Al Shifa Specialist Clinic", bookings: 1320, completion: "97.4%" },
      { name: "Al Hayat Medical Center", bookings: 1190, completion: "97.8%" },
    ],
  },
};

export default function AdminAnalytics() {
  const [period, setPeriod] = useState("This Quarter");
  const [exportNotice, setExportNotice] = useState("");

  const currentData = ANALYTICS_BY_PERIOD[period];

  const handleExportReport = () => {
    const lines = [
      `DocFinder Analytics Report (${period})`,
      `Monthly Growth: ${currentData.growth}`,
      `Successful Consultations: ${currentData.consultations}`,
      `Platform Rating: ${currentData.rating}`,
      ...currentData.clinics.map(
        (c) => `${c.name}: ${c.bookings} bookings (${c.completion})`
      ),
    ];

    const blob = new Blob([lines.join("\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `docfinder-analytics-${period.toLowerCase().replace(/\s+/g, "-")}.txt`;
    link.click();
    URL.revokeObjectURL(url);

    setExportNotice(`Report exported for ${period}.`);
  };

  return (
    <div>
      <header className="d-flex justify-content-between align-items-center bg-white px-4 py-3 rounded-4 shadow-sm mb-4 flex-wrap gap-3">
        <div>
          <h1 className="h4 fw-bold text-dark mb-0">Analytics &amp; Reports</h1>
          <p className="text-muted small mb-0">
            Platform performance metrics, revenue growth, and booking statistics.
          </p>
        </div>
        <div className="d-flex align-items-center gap-3">
          <select
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value);
              setExportNotice("");
            }}
            className="form-select form-select-sm w-auto"
          >
            <option value="This Quarter">This Quarter</option>
            <option value="This Month">This Month</option>
          </select>
          <button
            type="button"
            onClick={handleExportReport}
            className="btn btn-teal btn-sm px-3 py-2 d-inline-flex align-items-center gap-2"
          >
            <Download size={15} />
            <span>Export Report</span>
          </button>
          <span className="admin-badge-pill">AD</span>
        </div>
      </header>

      {exportNotice && (
        <div className="alert alert-success py-2 px-3 rounded-3 mb-4">
          {exportNotice}
        </div>
      )}

      <div className="row g-4 mb-4">
        <div className="col-md-4">
          <div className="card custom-card p-4">
            <span className="text-muted small fw-bold text-uppercase">
              Monthly Growth
            </span>
            <h3 className="fw-bold mt-2 text-dark">{currentData.growth}</h3>
            <span className="text-success small fw-medium d-inline-flex align-items-center gap-1">
              <TrendingUp size={15} />
              <span>{currentData.growthNote}</span>
            </span>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card custom-card p-4">
            <span className="text-muted small fw-bold text-uppercase">
              Successful Consultations
            </span>
            <h3 className="fw-bold mt-2 text-dark">
              {currentData.consultations}
            </h3>
            <span className="text-success small fw-medium d-inline-flex align-items-center gap-1">
              <CheckCircle size={15} />
              <span>{currentData.consultationsNote}</span>
            </span>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card custom-card p-4">
            <span className="text-muted small fw-bold text-uppercase">
              Platform Rating
            </span>
            <h3 className="fw-bold mt-2 text-dark">{currentData.rating}</h3>
            <span className="text-warning small fw-medium d-inline-flex align-items-center gap-1">
              <Star size={15} />
              <span>{currentData.ratingNote}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="card custom-card p-4">
        <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
          <div>
            <h5 className="fw-bold text-dark mb-1">
              Revenue &amp; Booking Trends ({period})
            </h5>
            <p className="text-muted small mb-0">
              Clinic performance breakdown across partner branches.
            </p>
          </div>
          <span className="badge bg-light text-dark border px-3 py-2">
            <BarChart3 size={14} className="me-1" />
            <span>{period}</span>
          </span>
        </div>

        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light text-secondary small text-uppercase">
              <tr>
                <th>Clinic</th>
                <th>Completed Bookings</th>
                <th>Completion Rate</th>
              </tr>
            </thead>
            <tbody>
              {currentData.clinics.map((clinic) => (
                <tr key={clinic.name}>
                  <td className="fw-semibold text-dark">{clinic.name}</td>
                  <td>{clinic.bookings}</td>
                  <td>
                    <span className="badge bg-success bg-opacity-10 text-success px-3 py-2 rounded-pill">
                      {clinic.completion}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}