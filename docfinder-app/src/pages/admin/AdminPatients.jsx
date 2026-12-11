import { useEffect, useMemo, useState } from "react";
import { UserPlus, Eye, Trash2 } from "lucide-react";
import { clinicsApi, patientsApi } from "../../services/adminApi";
import "../../styles/admin.css";

const APPOINTMENT_STATUS_LABELS = {
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  rescheduled: "Rescheduled",
};

function formatAppointmentDate(appointment) {
  const date = appointment?.date || "";
  const time = appointment?.timeSlot || "";
  return [date, time].filter(Boolean).join(" · ") || "—";
}

function statusLabel(status) {
  return APPOINTMENT_STATUS_LABELS[String(status || "").toLowerCase()] || "Confirmed";
}

const EMPTY_FORM = {
  name: "",
  email: "",
  phone: "",
  preferredClinic: "",
};

export default function AdminPatients() {
  const [patients, setPatients] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formData, setFormData] = useState(EMPTY_FORM);

  useEffect(() => {
    let active = true;

    Promise.allSettled([patientsApi.getAll(), clinicsApi.getAll()])
      .then(([patientsResult, clinicsResult]) => {
        if (!active) return;

        if (patientsResult.status === "fulfilled") {
          setPatients(patientsResult.value);
        } else {
          setError(
            patientsResult.reason?.message || "Could not load patients from the server."
          );
        }

        if (clinicsResult.status === "fulfilled") {
          const list = clinicsResult.value;
          setClinics(list);
          setFormData((prev) =>
            prev.preferredClinic
              ? prev
              : { ...prev, preferredClinic: list[0]?.name || "" }
          );
        } else {
          setError(
            (current) =>
              current ||
              clinicsResult.reason?.message ||
              "Could not load clinic options."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter((patient) => {
      const name = String(patient.name || "").toLowerCase();
      const email = String(patient.email || "").toLowerCase();
      const phone = String(patient.phone || "").toLowerCase();
      const clinic = String(patient.preferredClinic || "").toLowerCase();
      return (
        name.includes(q) ||
        email.includes(q) ||
        phone.includes(q) ||
        clinic.includes(q)
      );
    });
  }, [patients, searchQuery]);

  const handleRegisterPatient = async (e) => {
    e.preventDefault();
    if (saving) return;

    const name = formData.name.trim();
    const email = formData.email.trim();
    if (!name || !email) {
      setError("Patient name and email are required.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const result = await patientsApi.create({
        name,
        email,
        phone: formData.phone.trim(),
        preferredClinic: formData.preferredClinic,
      });

      if (result.patient) {
        setPatients((prev) => [result.patient, ...prev]);
      }
      setNotice(
        result.temporaryPassword
          ? `Patient registered. Temporary password: ${result.temporaryPassword}`
          : "Patient registered successfully."
      );
      setFormData({
        ...EMPTY_FORM,
        preferredClinic: clinics[0]?.name || "",
      });
      setShowForm(false);
    } catch (err) {
      setError(err.message || "Could not register the patient.");
    } finally {
      setSaving(false);
    }
  };

  const handleViewPatient = async (patient) => {
    setSelectedPatient(patient);
    setDetailLoading(true);
    setError("");

    try {
      const data = await patientsApi.getById(patient.id);
      setSelectedPatient({
        ...patient,
        ...data.patient,
        appointments: data.appointments,
      });
    } catch (err) {
      setError(err.message || "Could not load patient details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDeletePatient = async (patient) => {
    if (busyId) return;
    if (!window.confirm(`Remove ${patient.name} and their appointments?`)) {
      return;
    }

    setBusyId(String(patient.id));
    setError("");
    setNotice("");

    try {
      await patientsApi.remove(patient.id);
      setPatients((prev) =>
        prev.filter((item) => String(item.id) !== String(patient.id))
      );
      if (selectedPatient && String(selectedPatient.id) === String(patient.id)) {
        setSelectedPatient(null);
      }
      setNotice(`${patient.name} was removed from the patient directory.`);
    } catch (err) {
      setError(err.message || "Could not delete the patient.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <div>
      <header className="d-flex justify-content-between align-items-center bg-white px-4 py-3 rounded-4 shadow-sm mb-4 flex-wrap gap-3">
        <div>
          <h1 className="h4 fw-bold text-dark mb-0">Patients Directory</h1>
          <p className="text-muted small mb-0">
            Monitor registered patient records, medical histories, and active bookings.
          </p>
        </div>
        <div className="d-flex align-items-center gap-3">
          <input
            type="text"
            placeholder="Search patient..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="form-control form-control-sm"
          />
          <span className="badge bg-secondary rounded-circle p-3 fw-bold">
            AD
          </span>
        </div>
      </header>

      {error && (
        <div className="alert alert-danger py-2 px-3 rounded-3 mb-4">{error}</div>
      )}
      {notice && (
        <div className="alert alert-success py-2 px-3 rounded-3 mb-4">
          {notice}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleRegisterPatient}
          className="card custom-card p-4 mb-4"
        >
          <h5 className="fw-bold text-dark mb-3">Register New Patient</h5>
          <div className="row g-3">
            <div className="col-md-3">
              <input
                type="text"
                placeholder="Patient Name"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="form-control"
                required
              />
            </div>
            <div className="col-md-3">
              <input
                type="email"
                placeholder="Email Address"
                value={formData.email}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
                className="form-control"
                required
              />
            </div>
            <div className="col-md-3">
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
            <div className="col-md-3">
              <select
                value={formData.preferredClinic}
                onChange={(e) =>
                  setFormData({ ...formData, preferredClinic: e.target.value })
                }
                className="form-select"
              >
                <option value="">
                  {clinics.length ? "Select preferred clinic" : "No clinics available"}
                </option>
                {clinics.map((clinic) => (
                  <option key={clinic.id} value={clinic.name}>
                    {clinic.name}
                    {clinic.city ? ` - ${clinic.city}` : ""}
                  </option>
                ))}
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
              {saving ? "Saving..." : "Save Patient"}
            </button>
          </div>
        </form>
      )}

      {selectedPatient && (
        <div className="card custom-card p-4 mb-4">
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <h5 className="fw-bold text-dark mb-1">{selectedPatient.name}</h5>
              <p className="text-muted small mb-0">
                Email: {selectedPatient.email} | Phone:{" "}
                {selectedPatient.phone || "Not provided"} | Clinic:{" "}
                {selectedPatient.preferredClinic || "Not specified"} | Bookings:{" "}
                {selectedPatient.bookings || 0}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedPatient(null)}
              className="btn btn-sm btn-outline-secondary"
            >
              Close
            </button>
          </div>

          {detailLoading ? (
            <p className="text-muted small mt-3 mb-0">
              Loading patient details...
            </p>
          ) : (selectedPatient.appointments || []).length > 0 ? (
            <div className="table-responsive mt-3">
              <table className="table table-sm align-middle mb-0">
                <thead className="table-light text-secondary small text-uppercase">
                  <tr>
                    <th>Doctor</th>
                    <th>Clinic</th>
                    <th>Date &amp; Time</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedPatient.appointments.map((appointment) => (
                    <tr key={appointment.id || appointment._id}>
                      <td>{appointment.doctorName || "Doctor"}</td>
                      <td>{appointment.clinic || "—"}</td>
                      <td>{formatAppointmentDate(appointment)}</td>
                      <td>{statusLabel(appointment.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-muted small mt-3 mb-0">
              No appointments recorded for this patient yet.
            </p>
          )}
        </div>
      )}

      <div className="card custom-card p-4">
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h5 className="fw-bold text-dark mb-0">Registered Patients List</h5>
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="btn btn-teal btn-sm px-3 py-2 d-inline-flex align-items-center gap-2"
          >
            <UserPlus size={16} />
            <span>Register Patient</span>
          </button>
        </div>

        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light text-secondary small text-uppercase">
              <tr>
                <th>Patient Name</th>
                <th>Email Address</th>
                <th>Phone</th>
                <th>Total Bookings</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className="text-center text-muted py-4">
                    Loading patients...
                  </td>
                </tr>
              ) : filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan="5" className="text-center text-muted py-4">
                    No matching patients found.
                  </td>
                </tr>
              ) : (
                filteredPatients.map((patient) => (
                  <tr key={patient.id}>
                    <td className="fw-semibold text-dark">{patient.name}</td>
                    <td>{patient.email}</td>
                    <td>{patient.phone || "—"}</td>
                    <td>
                      <span className="badge bg-info bg-opacity-10 text-info px-3 py-2 rounded-pill">
                        {patient.bookings || 0}{" "}
                        {patient.bookings === 1 ? "Booking" : "Bookings"}
                      </span>
                    </td>
                    <td>
                      <div className="d-flex align-items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleViewPatient(patient)}
                          className="btn btn-sm text-primary"
                          title="View Patient Details"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePatient(patient)}
                          className="btn btn-sm text-danger"
                          title="Delete Patient"
                          disabled={busyId === String(patient.id)}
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
    </div>
  );
}
