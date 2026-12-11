import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, CheckCircle, Trash2, Eye, X } from "lucide-react";
import DoctorAvatar from "../../components/doctorAvatar/DoctorAvatar";
import { resolveImageSrc } from "../../services/catalogApi";
import { clinicsApi, doctorsApi } from "../../services/adminApi";
import { SPECIALTIES } from "../data/docfinderData";
import "../../styles/admin.css";

const EMPTY_FORM = {
  name: "",
  specialty: "",
  customSpecialty: "",
  clinic: "",
  status: "Verified",
};

function normalizeDoctor(item, index, forcedStatus) {
  const isApproved =
    forcedStatus === "Verified" ||
    item.approved === true ||
    item.isApproved === true ||
    item.status === "Verified" ||
    item.status === "approved";

  return {
    id: item.id ?? item._id ?? index + 1,
    name: item.name || "Unnamed Doctor",
    title: item.title || "",
    specialty: item.specialty || "General",
    clinic: item.clinic || "Al Noor Medical Clinic",
    location: item.location || item.city || "",
    experience: item.experienceYears ?? item.experience ?? 0,
    about: item.about || "",
    image: resolveImageSrc(item.avatar || item.image, ""),
    gender: String(item.gender || "").toLowerCase(),
    proof: resolveImageSrc(item.proof, ""),
    status: isApproved ? "Verified" : "Pending",
  };
}

async function fetchDoctorsData() {
  const [approvedRes, pendingRes, clinicsRes] = await Promise.allSettled([
    doctorsApi.getApproved(),
    doctorsApi.getPending(),
    clinicsApi.getAll(),
  ]);
  return { approvedRes, pendingRes, clinicsRes };
}

export default function AdminDoctors() {
  const [doctors, setDoctors] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [proofFailed, setProofFailed] = useState(false);

  const applyDoctorsData = useCallback(
    ({ approvedRes, pendingRes, clinicsRes }) => {
      const approvedList =
        approvedRes.status === "fulfilled"
          ? approvedRes.value.map((d, i) => normalizeDoctor(d, i, "Verified"))
          : [];

      const pendingList =
        pendingRes.status === "fulfilled"
          ? pendingRes.value.map((d, i) =>
              normalizeDoctor(d, approvedList.length + i, "Pending")
            )
          : [];

      setDoctors([...pendingList, ...approvedList]);

      const clinicNames =
        clinicsRes.status === "fulfilled"
          ? clinicsRes.value.map((c) => c.name || c.clinicName).filter(Boolean)
          : [];

      setClinics(clinicNames);
      if (clinicNames.length > 0) {
        setFormData((prev) => ({
          ...prev,
          clinic: prev.clinic || clinicNames[0],
        }));
      }

      if (
        approvedRes.status === "rejected" &&
        pendingRes.status === "rejected"
      ) {
        setError(
          approvedRes.reason?.message ||
            pendingRes.reason?.message ||
            "Failed to load doctors from server."
        );
      } else {
        setError("");
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    fetchDoctorsData().then((data) => {
      if (!active) return;
      applyDoctorsData(data);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [applyDoctorsData]);

  const reloadDoctors = async ({ silent = false } = {}) => {
    if (!silent) setIsLoading(true);
    const data = await fetchDoctorsData();
    applyDoctorsData(data);
    if (!silent) setIsLoading(false);
  };

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return doctors;
    return doctors.filter(
      (doc) =>
        doc.name.toLowerCase().includes(q) ||
        doc.specialty.toLowerCase().includes(q) ||
        doc.clinic.toLowerCase().includes(q) ||
        doc.status.toLowerCase().includes(q)
    );
  }, [doctors, searchQuery]);

  const openDetails = (doc) => {
    setSelectedDoctor(doc);
    setProofFailed(false);
  };

  const closeDetails = () => {
    setSelectedDoctor(null);
    setProofFailed(false);
  };

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    if (saving) return;

    const name = formData.name.trim();
    const specialty =
      formData.specialty === "Other"
        ? formData.customSpecialty.trim()
        : formData.specialty.trim();
    if (!name || !specialty) {
      setError("Doctor name and specialty are required.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await doctorsApi.create({
        name,
        specialty,
        clinic: formData.clinic || clinics[0] || "",
        status: formData.status || "Verified",
      });

      setFormData({
        ...EMPTY_FORM,
        clinic: clinics[0] || "",
      });
      setShowForm(false);
      setNotice(`${name} was added to the doctor directory.`);
      await reloadDoctors({ silent: true });
    } catch (err) {
      setError(err.message || "Failed to add doctor.");
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (doc) => {
    if (doc.status === "Verified" || busyId) return;

    setBusyId(String(doc.id));
    setError("");
    setNotice("");

    try {
      await doctorsApi.approve(doc.id);
      setNotice(`${doc.name} was approved.`);
      await reloadDoctors({ silent: true });
      if (selectedDoctor && String(selectedDoctor.id) === String(doc.id)) {
        closeDetails();
      }
    } catch (err) {
      setError(err.message || "Failed to approve doctor.");
    } finally {
      setBusyId("");
    }
  };

  const handleDelete = async (doc) => {
    if (busyId) return;
    if (
      !window.confirm(
        `Delete ${doc.name}? This also removes their scheduled appointments.`
      )
    ) {
      return;
    }

    setBusyId(String(doc.id));
    setError("");
    setNotice("");

    try {
      await doctorsApi.remove(doc.id);
      setNotice(`${doc.name} was removed from the doctor directory.`);
      await reloadDoctors({ silent: true });
      if (selectedDoctor && String(selectedDoctor.id) === String(doc.id)) {
        closeDetails();
      }
    } catch (err) {
      setError(err.message || "Failed to delete doctor.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <div>
      <header className="d-flex justify-content-between align-items-center bg-white px-4 py-3 rounded-4 shadow-sm mb-4 flex-wrap gap-3">
        <div>
          <h1 className="h4 fw-bold text-dark mb-0">Doctors Management</h1>
          <p className="text-muted small mb-0">
            Verify pending doctor profiles, manage schedules, and review specialties.
          </p>
        </div>
        <div className="d-flex align-items-center gap-3 admin-page-controls">
          <input
            type="text"
            placeholder="Search doctor..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="form-control form-control-sm"
          />
          <span className="admin-user-badge">AD</span>
        </div>
      </header>

      {error && (
        <div className="alert alert-danger py-2 px-3 rounded-3 mb-4">
          {error}
        </div>
      )}
      {notice && (
        <div className="alert alert-success py-2 px-3 rounded-3 mb-4">
          {notice}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleAddDoctor} className="card custom-card admin-doctor-form p-4 mb-4">
          <h5 className="fw-bold text-dark mb-3">Add New Doctor</h5>
          <div className="row g-3 align-items-start">
            <div className="col-md-6 col-xl-3">
              <label className="admin-form-label" htmlFor="admin-doctor-name">
                Doctor Name
              </label>
              <input
                id="admin-doctor-name"
                type="text"
                placeholder="Doctor Name"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="form-control"
                required
              />
            </div>
            <div className="col-md-6 col-xl-3">
              <label className="admin-form-label" htmlFor="admin-doctor-specialty">
                Specialty
              </label>
              <select
                id="admin-doctor-specialty"
                value={formData.specialty}
                onChange={(e) => {
                  const value = e.target.value;
                  setFormData((prev) => ({
                    ...prev,
                    specialty: value,
                    customSpecialty:
                      value === "Other" ? prev.customSpecialty : "",
                  }));
                }}
                className="form-select"
                required
              >
                <option value="">Select specialty</option>
                {SPECIALTIES.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name}
                  </option>
                ))}
                <option value="Other">Other</option>
              </select>
              {formData.specialty === "Other" ? (
                <input
                  type="text"
                  placeholder="Enter custom specialty"
                  value={formData.customSpecialty}
                  onChange={(e) =>
                    setFormData({ ...formData, customSpecialty: e.target.value })
                  }
                  className="form-control admin-custom-specialty"
                  aria-label="Custom specialty"
                  required
                />
              ) : null}
            </div>
            <div className="col-md-6 col-xl-3">
              <label className="admin-form-label" htmlFor="admin-doctor-clinic">
                Clinic
              </label>
              <select
                id="admin-doctor-clinic"
                value={formData.clinic}
                onChange={(e) =>
                  setFormData({ ...formData, clinic: e.target.value })
                }
                className="form-select"
              >
                {clinics.length === 0 ? (
                  <option value="Al Noor Medical Clinic">
                    Al Noor Medical Clinic
                  </option>
                ) : (
                  clinics.map((clinicName) => (
                    <option key={clinicName} value={clinicName}>
                      {clinicName}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="col-md-6 col-xl-3">
              <label className="admin-form-label" htmlFor="admin-doctor-status">
                Verification Status
              </label>
              <select
                id="admin-doctor-status"
                value={formData.status}
                onChange={(e) =>
                  setFormData({ ...formData, status: e.target.value })
                }
                className="form-select"
              >
                <option value="Verified">Verified (approved)</option>
                <option value="Pending">Pending approval</option>
              </select>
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
              {saving ? "Saving..." : "Save Doctor"}
            </button>
          </div>
        </form>
      )}

      <div className="card custom-card p-4">
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h5 className="fw-bold text-dark mb-0">Registered Doctors List</h5>
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="btn btn-teal btn-sm px-3 py-2 d-inline-flex align-items-center gap-2"
          >
            <Plus size={16} />
            <span>Add New Doctor</span>
          </button>
        </div>

        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light text-secondary small text-uppercase">
              <tr>
                <th>Doctor Name</th>
                <th>Specialty</th>
                <th>Clinic</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan="5" className="text-center text-muted py-4">
                    Loading doctors...
                  </td>
                </tr>
              ) : filteredDoctors.length === 0 ? (
                <tr>
                  <td colSpan="5" className="text-center text-muted py-4">
                    No matching doctors found.
                  </td>
                </tr>
              ) : (
                filteredDoctors.map((doc) => (
                  <tr key={doc.id}>
                    <td>
                      <div className="admin-doctor-cell">
                        <DoctorAvatar doctor={doc} className="admin-doctor-avatar" />
                        <div>
                          <span className="admin-doctor-name">{doc.name}</span>
                          {doc.title && doc.title !== doc.specialty ? (
                            <span className="admin-doctor-title">{doc.title}</span>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td>{doc.specialty}</td>
                    <td>{doc.clinic}</td>
                    <td>
                      <span
                        className={`badge px-3 py-2 rounded-pill ${
                          doc.status === "Verified"
                            ? "bg-success bg-opacity-10 text-success"
                            : "bg-warning bg-opacity-10 text-warning"
                        }`}
                      >
                        {doc.status}
                      </span>
                    </td>
                    <td>
                      <div className="d-flex align-items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openDetails(doc)}
                          className="btn btn-sm admin-doctor-view-btn"
                          title="View Doctor Details"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprove(doc)}
                          className="btn btn-sm text-success"
                          title="Approve Doctor"
                          disabled={
                            doc.status === "Verified" ||
                            busyId === String(doc.id)
                          }
                        >
                          <CheckCircle size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(doc)}
                          className="btn btn-sm text-danger"
                          title="Delete Doctor"
                          disabled={busyId === String(doc.id)}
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

      {selectedDoctor ? (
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
            aria-labelledby="admin-doctor-modal-title"
          >
            <button
              type="button"
              className="admin-doctor-modal-close"
              aria-label="Close doctor details"
              onClick={closeDetails}
            >
              <X size={18} />
            </button>

            <div className="admin-doctor-modal-head">
              <DoctorAvatar
                doctor={selectedDoctor}
                className="admin-doctor-modal-avatar"
              />
              <div>
                <h2 id="admin-doctor-modal-title">{selectedDoctor.name}</h2>
                <p>
                  {selectedDoctor.title || selectedDoctor.specialty}
                  {selectedDoctor.title && selectedDoctor.title !== selectedDoctor.specialty
                    ? ` · ${selectedDoctor.specialty}`
                    : ""}
                </p>
                <span
                  className={`admin-doctor-status ${
                    selectedDoctor.status === "Verified" ? "is-verified" : "is-pending"
                  }`}
                >
                  {selectedDoctor.status}
                </span>
              </div>
            </div>

            <div className="admin-doctor-details">
              <div className="admin-doctor-detail">
                <span>Clinic</span>
                <strong>{selectedDoctor.clinic}</strong>
              </div>
              <div className="admin-doctor-detail">
                <span>Specialty</span>
                <strong>{selectedDoctor.specialty}</strong>
              </div>
              <div className="admin-doctor-detail">
                <span>Location</span>
                <strong>{selectedDoctor.location || "Not provided"}</strong>
              </div>
              <div className="admin-doctor-detail">
                <span>Experience</span>
                <strong>
                  {selectedDoctor.experience
                    ? `${selectedDoctor.experience}+ years`
                    : "Not provided"}
                </strong>
              </div>
            </div>

            {selectedDoctor.about ? (
              <p className="admin-doctor-about">{selectedDoctor.about}</p>
            ) : null}

            <div className="admin-doctor-proof">
              <h3>Qualification proof</h3>
              {selectedDoctor.proof && !proofFailed ? (
                <img
                  className="admin-doctor-proof-image"
                  src={selectedDoctor.proof}
                  alt={`${selectedDoctor.name} qualification proof`}
                  onError={() => setProofFailed(true)}
                />
              ) : (
                <div className="admin-doctor-proof-empty">
                  No qualification proof uploaded.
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
              {selectedDoctor.status !== "Verified" ? (
                <button
                  type="button"
                  className="admin-doctor-modal-approve"
                  onClick={() => handleApprove(selectedDoctor)}
                  disabled={busyId === String(selectedDoctor.id)}
                >
                  <CheckCircle size={16} />
                  {busyId === String(selectedDoctor.id)
                    ? "Approving..."
                    : "Approve Doctor"}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
