import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Eye,
  Trash2,
  CheckCircle2,
  XCircle,
  MapPin,
  Phone,
  Clock,
  CalendarDays,
  Hospital,
  FileCheck2,
  X,
} from "lucide-react";
import { clinicsApi, clinicsAdminApi } from "../../services/adminApi";
import { resolveImageSrc } from "../../services/catalogApi";
import "../../styles/admin.css";
import "../../styles/adminClinics.css";

function clinicStatus(item) {
  if (item.approved === false) {
    return String(item.status || "").toLowerCase() === "rejected"
      ? "Rejected"
      : "Pending";
  }
  return "Verified";
}

function normalizeClinic(item, index) {
  const status = clinicStatus(item);
  return {
    id: item.id != null ? item.id : item._id || index + 1,
    name: item.name || item.clinicName || "Unnamed Clinic",
    location: item.location || item.city || "Cairo",
    address: item.address || item.location || "Cairo, Egypt",
    phone: item.phone || item.contactNumber || "Not provided",
    workingHours: item.workingHours || item.hours || "09:00 AM - 09:00 PM",
    workingDays: Array.isArray(item.workingDays) ? item.workingDays : [],
    proof: resolveImageSrc(item.proof, ""),
    status,
    isApproved: status === "Verified",
  };
}

function formatDays(days) {
  if (!Array.isArray(days) || days.length === 0) return "Not specified";
  return days.join(", ");
}

function statusClass(status) {
  if (status === "Verified") return "is-verified";
  if (status === "Rejected") return "is-rejected";
  return "is-pending";
}

export default function AdminClinics() {
  const [clinics, setClinics] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClinic, setSelectedClinic] = useState(null);
  const [proofFailed, setProofFailed] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    location: "Cairo",
    address: "",
    phone: "",
    workingHours: "09:00 AM - 09:00 PM",
  });

  const loadClinics = async ({ silent = false } = {}) => {
    if (!silent) setIsLoading(true);
    try {
      setError("");
      const list = await clinicsAdminApi.getAll();
      setClinics(list.map(normalizeClinic));
    } catch (err) {
      setError(err.message || "Failed to fetch clinics from server.");
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const list = await clinicsAdminApi.getAll();
        if (active) setClinics(list.map(normalizeClinic));
      } catch (err) {
        if (active) setError(err.message || "Failed to fetch clinics from server.");
      } finally {
        if (active) setIsLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, []);

  const filteredClinics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return clinics;
    return clinics.filter(
      (clinic) =>
        clinic.name.toLowerCase().includes(q) ||
        clinic.location.toLowerCase().includes(q) ||
        clinic.address.toLowerCase().includes(q) ||
        clinic.phone.toLowerCase().includes(q) ||
        clinic.status.toLowerCase().includes(q)
    );
  }, [clinics, searchQuery]);

  const pendingClinics = useMemo(
    () => filteredClinics.filter((clinic) => clinic.status === "Pending"),
    [filteredClinics]
  );

  const rejectedClinics = useMemo(
    () => filteredClinics.filter((clinic) => clinic.status === "Rejected"),
    [filteredClinics]
  );

  const activeClinics = useMemo(
    () => filteredClinics.filter((clinic) => clinic.isApproved),
    [filteredClinics]
  );

  const openDetails = (clinic) => {
    setSelectedClinic(clinic);
    setProofFailed(false);
  };

  const closeDetails = () => {
    setSelectedClinic(null);
    setProofFailed(false);
  };

  const handleAddClinic = async (e) => {
    e.preventDefault();
    if (saving || !formData.name.trim()) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await clinicsApi.create({
        name: formData.name.trim(),
        location: formData.location.trim() || "Cairo",
        address: formData.address.trim() || formData.location.trim() || "Cairo, Egypt",
        phone: formData.phone.trim() || "01000000000",
        workingHours: formData.workingHours.trim() || "09:00 AM - 09:00 PM",
      });

      setFormData({
        name: "",
        location: "Cairo",
        address: "",
        phone: "",
        workingHours: "09:00 AM - 09:00 PM",
      });
      setShowForm(false);
      setNotice("Clinic added and activated.");
      await loadClinics({ silent: true });
    } catch (err) {
      setError(err.message || "Failed to add clinic.");
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (clinic) => {
    if (busyId || clinic.status === "Verified") return;

    setBusyId(String(clinic.id));
    setError("");
    setNotice("");

    try {
      await clinicsAdminApi.approve(clinic.id);
      setNotice(`${clinic.name} was approved and is now active.`);
      await loadClinics({ silent: true });
      if (selectedClinic && String(selectedClinic.id) === String(clinic.id)) {
        closeDetails();
      }
    } catch (err) {
      setError(err.message || "Failed to approve clinic.");
    } finally {
      setBusyId("");
    }
  };

  const handleReject = async (clinic) => {
    if (busyId) return;
    if (
      !window.confirm(
        `Reject ${clinic.name}? The clinic stays hidden from patients and doctors until it is approved.`
      )
    ) {
      return;
    }

    setBusyId(String(clinic.id));
    setError("");
    setNotice("");

    try {
      await clinicsAdminApi.reject(clinic.id);
      setNotice(`${clinic.name} was rejected.`);
      await loadClinics({ silent: true });
      if (selectedClinic && String(selectedClinic.id) === String(clinic.id)) {
        closeDetails();
      }
    } catch (err) {
      setError(err.message || "Failed to reject clinic.");
    } finally {
      setBusyId("");
    }
  };

  const handleDelete = async (clinic) => {
    if (busyId) return;
    if (!window.confirm(`Delete ${clinic.name}? This cannot be undone.`)) return;

    setBusyId(String(clinic.id));
    setError("");
    setNotice("");

    try {
      await clinicsApi.remove(clinic.id);
      setNotice(`${clinic.name} was removed.`);
      await loadClinics({ silent: true });
      if (selectedClinic && String(selectedClinic.id) === String(clinic.id)) {
        closeDetails();
      }
    } catch (err) {
      setError(err.message || "Failed to delete clinic.");
    } finally {
      setBusyId("");
    }
  };

  const renderReviewCard = (clinic) => (
    <article className="admin-clinic-card" key={clinic.id}>
      <div className="admin-clinic-card-head">
        <span className="admin-clinic-icon">
          <Hospital size={18} />
        </span>
        <div className="admin-clinic-card-title">
          <h6>{clinic.name}</h6>
          <span className={`admin-clinic-badge ${statusClass(clinic.status)}`}>
            {clinic.status}
          </span>
        </div>
      </div>

      <ul className="admin-clinic-meta">
        <li>
          <MapPin size={14} /> {clinic.location} · {clinic.address}
        </li>
        <li>
          <Phone size={14} /> {clinic.phone}
        </li>
        <li>
          <Clock size={14} /> {clinic.workingHours}
        </li>
        <li>
          <CalendarDays size={14} /> {formatDays(clinic.workingDays)}
        </li>
        <li>
          <FileCheck2 size={14} />{" "}
          {clinic.proof
            ? "Verification document uploaded"
            : "No verification document uploaded"}
        </li>
      </ul>

      <div className="admin-clinic-card-actions">
        <button
          type="button"
          className="admin-clinic-btn admin-clinic-btn-view"
          onClick={() => openDetails(clinic)}
        >
          <Eye size={15} /> Review
        </button>
        <button
          type="button"
          className="admin-clinic-btn admin-clinic-btn-approve"
          onClick={() => handleApprove(clinic)}
          disabled={busyId === String(clinic.id)}
        >
          <CheckCircle2 size={15} />
          {busyId === String(clinic.id) ? "Saving..." : "Approve"}
        </button>
        <button
          type="button"
          className="admin-clinic-btn admin-clinic-btn-reject"
          onClick={() => handleReject(clinic)}
          disabled={busyId === String(clinic.id)}
        >
          <XCircle size={15} /> Reject
        </button>
      </div>
    </article>
  );

  return (
    <div>
      <header className="d-flex justify-content-between align-items-center bg-white px-4 py-3 rounded-4 shadow-sm mb-4 flex-wrap gap-3">
        <div>
          <h1 className="h4 fw-bold text-dark mb-0">Partner Clinics</h1>
          <p className="text-muted small mb-0">
            Review clinic submissions and approve them before they go live.
          </p>
        </div>
        <div className="d-flex align-items-center gap-3">
          <input
            type="text"
            placeholder="Search clinic..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="form-control form-control-sm"
          />
          <span className="badge bg-secondary rounded-circle p-3 fw-bold">AD</span>
        </div>
      </header>

      {error && (
        <div className="alert alert-danger py-2 px-3 rounded-3 mb-4">{error}</div>
      )}
      {notice && (
        <div className="alert alert-success py-2 px-3 rounded-3 mb-4">{notice}</div>
      )}

      <section className="card custom-card admin-clinic-review p-4 mb-4">
        <div className="admin-clinic-review-head">
          <div>
            <h5 className="fw-bold text-dark mb-1">
              Pending Clinic Approvals
              <span className="admin-clinic-count">{pendingClinics.length}</span>
            </h5>
            <p className="text-muted small mb-0">
              These clinics are hidden from patients and doctors until a Super Admin approves them.
            </p>
          </div>
        </div>

        {isLoading ? (
          <p className="admin-clinic-empty">Loading clinic submissions...</p>
        ) : pendingClinics.length === 0 ? (
          <p className="admin-clinic-empty">
            No clinics are waiting for approval right now.
          </p>
        ) : (
          <div className="admin-clinic-grid">
            {pendingClinics.map(renderReviewCard)}
          </div>
        )}

        {rejectedClinics.length > 0 ? (
          <div className="admin-clinic-rejected">
            <h6 className="admin-clinic-subtitle">Rejected clinics</h6>
            <div className="admin-clinic-grid">
              {rejectedClinics.map(renderReviewCard)}
            </div>
          </div>
        ) : null}
      </section>

      {showForm && (
        <form onSubmit={handleAddClinic} className="card custom-card p-4 mb-4">
          <h5 className="fw-bold text-dark mb-3">Add Partner Clinic</h5>
          <div className="row g-3">
            <div className="col-md-3">
              <input
                type="text"
                placeholder="Clinic Name"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="form-control"
                required
              />
            </div>
            <div className="col-md-2">
              <input
                type="text"
                placeholder="City / Branch"
                value={formData.location}
                onChange={(e) =>
                  setFormData({ ...formData, location: e.target.value })
                }
                className="form-control"
              />
            </div>
            <div className="col-md-3">
              <input
                type="text"
                placeholder="Address"
                value={formData.address}
                onChange={(e) =>
                  setFormData({ ...formData, address: e.target.value })
                }
                className="form-control"
              />
            </div>
            <div className="col-md-2">
              <input
                type="text"
                placeholder="Phone Number"
                value={formData.phone}
                onChange={(e) =>
                  setFormData({ ...formData, phone: e.target.value })
                }
                className="form-control"
              />
            </div>
            <div className="col-md-2">
              <input
                type="text"
                placeholder="Working Hours"
                value={formData.workingHours}
                onChange={(e) =>
                  setFormData({ ...formData, workingHours: e.target.value })
                }
                className="form-control"
              />
            </div>
          </div>
          <div className="d-flex justify-content-end gap-2 mt-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="btn btn-light btn-sm px-3 py-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-teal btn-sm px-4 py-2"
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Clinic"}
            </button>
          </div>
        </form>
      )}

      <div className="card custom-card p-4">
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h5 className="fw-bold text-dark mb-0">Active Partner Clinics</h5>
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="btn btn-teal btn-sm px-3 py-2 d-inline-flex align-items-center gap-2"
          >
            <Plus size={16} />
            <span>Add Clinic</span>
          </button>
        </div>

        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light text-secondary small text-uppercase">
              <tr>
                <th>Clinic Name</th>
                <th>Location / Branch</th>
                <th>Contact Number</th>
                <th>Working Hours</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan="6" className="text-center text-muted py-4">
                    Loading clinics...
                  </td>
                </tr>
              ) : activeClinics.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center text-muted py-4">
                    No active clinics found.
                  </td>
                </tr>
              ) : (
                activeClinics.map((clinic) => (
                  <tr key={clinic.id}>
                    <td className="fw-semibold text-dark">{clinic.name}</td>
                    <td>{clinic.location}</td>
                    <td>{clinic.phone}</td>
                    <td>{clinic.workingHours}</td>
                    <td>
                      <span className="admin-clinic-badge is-verified">
                        {clinic.status}
                      </span>
                    </td>
                    <td>
                      <div className="d-flex align-items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openDetails(clinic)}
                          className="btn btn-sm text-primary"
                          title="View Details"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(clinic)}
                          className="btn btn-sm text-danger"
                          title="Delete Clinic"
                          disabled={busyId === String(clinic.id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedClinic ? (
        <div
          className="admin-doctor-modal"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDetails();
          }}
        >
          <div
            className="admin-doctor-modal-box"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-clinic-modal-title"
          >
            <button
              type="button"
              className="admin-doctor-modal-close"
              aria-label="Close clinic details"
              onClick={closeDetails}
            >
              <X size={18} />
            </button>

            <div className="admin-doctor-modal-head">
              <span className="admin-clinic-modal-avatar">
                <Hospital size={26} />
              </span>
              <div>
                <h2 id="admin-clinic-modal-title">{selectedClinic.name}</h2>
                <p>
                  {selectedClinic.location} · {selectedClinic.address}
                </p>
                <span
                  className={`admin-doctor-status ${statusClass(selectedClinic.status)}`}
                >
                  {selectedClinic.status}
                </span>
              </div>
            </div>

            <div className="admin-doctor-details">
              <div className="admin-doctor-detail">
                <span>Phone</span>
                <strong>{selectedClinic.phone}</strong>
              </div>
              <div className="admin-doctor-detail">
                <span>Working Hours</span>
                <strong>{selectedClinic.workingHours}</strong>
              </div>
              <div className="admin-doctor-detail">
                <span>Working Days</span>
                <strong>{formatDays(selectedClinic.workingDays)}</strong>
              </div>
              <div className="admin-doctor-detail">
                <span>Address</span>
                <strong>{selectedClinic.address}</strong>
              </div>
            </div>

            <div className="admin-doctor-proof">
              <h3>Verification document</h3>
              {selectedClinic.proof && !proofFailed ? (
                <img
                  className="admin-doctor-proof-image"
                  src={selectedClinic.proof}
                  alt={`${selectedClinic.name} verification document`}
                  onError={() => setProofFailed(true)}
                />
              ) : (
                <div className="admin-doctor-proof-empty">
                  No verification document uploaded.
                </div>
              )}
            </div>

            <div className="admin-doctor-modal-actions">
              <button
                type="button"
                className="admin-doctor-modal-secondary"
                onClick={closeDetails}
              >
                Close
              </button>
              {selectedClinic.status !== "Verified" ? (
                <button
                  type="button"
                  className="admin-clinic-btn admin-clinic-btn-reject"
                  onClick={() => handleReject(selectedClinic)}
                  disabled={busyId === String(selectedClinic.id)}
                >
                  <XCircle size={16} /> Reject
                </button>
              ) : null}
              {selectedClinic.status !== "Verified" ? (
                <button
                  type="button"
                  className="admin-doctor-modal-approve"
                  onClick={() => handleApprove(selectedClinic)}
                  disabled={busyId === String(selectedClinic.id)}
                >
                  <CheckCircle2 size={16} />
                  {busyId === String(selectedClinic.id)
                    ? "Approving..."
                    : "Approve Clinic"}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
