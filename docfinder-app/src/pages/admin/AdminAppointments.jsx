import { useEffect, useMemo, useState } from "react";
import { Plus, CheckCircle, XCircle, Trash2 } from "lucide-react";
import {
  adminAppointmentsApi,
  clinicsApi,
  doctorsApi,
  patientsApi,
} from "../../services/adminApi";
import { fetchDoctorAvailability } from "../../services/appointmentsApi";
import "../../styles/admin.css";

const STATUS_LABELS = {
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  rescheduled: "Rescheduled",
};

const STATUS_BADGES = {
  confirmed: "bg-success bg-opacity-10 text-success",
  cancelled: "bg-danger bg-opacity-10 text-danger",
  rescheduled: "bg-warning bg-opacity-10 text-warning",
};

const EMPTY_FORM = {
  patientId: "",
  doctorId: "",
  clinicId: "",
  date: "",
  timeSlot: "",
};

function todayIsoDate() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function normalizeAppointment(raw) {
  // Only appointments with a numeric `id` are managed by the current API.
  // Legacy documents without one are skipped so their actions cannot fail.
  const numericId =
    raw?.id != null && Number.isFinite(Number(raw.id)) ? Number(raw.id) : null;
  if (numericId == null) return null;

  const status = String(raw?.status || "confirmed").toLowerCase();
  const date = raw?.date || "";
  const timeSlot = raw?.timeSlot || "";

  return {
    id: numericId,
    patient: raw?.patientName || "Patient",
    doctor: raw?.doctorName || `Doctor #${raw?.doctorId || ""}`,
    clinic: raw?.clinic || "—",
    date,
    timeSlot,
    dateTime: [date, timeSlot].filter(Boolean).join(" · ") || "—",
    queueNo:
      raw?.queueNumber != null
        ? `#${String(raw.queueNumber).padStart(2, "0")}`
        : "—",
    status: STATUS_LABELS[status] || "Confirmed",
    rawStatus: status,
  };
}

export default function AdminAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [patients, setPatients] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);

  useEffect(() => {
    let active = true;

    Promise.allSettled([
      adminAppointmentsApi.getAll(),
      doctorsApi.getApproved(),
      clinicsApi.getAll(),
      patientsApi.getAll(),
    ])
      .then(([appointmentsResult, doctorsResult, clinicsResult, patientsResult]) => {
        if (!active) return;

        if (appointmentsResult.status === "fulfilled") {
          setAppointments(
            appointmentsResult.value.map(normalizeAppointment).filter(Boolean)
          );
        } else {
          setError(
            appointmentsResult.reason?.message ||
              "Could not load appointments from the server."
          );
        }

        if (doctorsResult.status === "fulfilled") {
          setDoctors(doctorsResult.value);
        } else {
          setError(
            (current) =>
              current ||
              doctorsResult.reason?.message ||
              "Could not load doctor options."
          );
        }

        if (clinicsResult.status === "fulfilled") {
          setClinics(clinicsResult.value);
        } else {
          setError(
            (current) =>
              current ||
              clinicsResult.reason?.message ||
              "Could not load clinic options."
          );
        }

        if (patientsResult.status === "fulfilled") {
          setPatients(patientsResult.value);
        } else {
          setError(
            (current) =>
              current ||
              patientsResult.reason?.message ||
              "Could not load patient options."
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

  useEffect(() => {
    const doctorId = Number(formData.doctorId);
    const date = formData.date;
    if (!doctorId || !date) return undefined;

    let active = true;
    fetchDoctorAvailability(doctorId, date)
      .then((data) => {
        if (active) setSlots(data.slots || []);
      })
      .catch(() => {
        if (active) setSlots([]);
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [formData.doctorId, formData.date]);

  const filteredDoctors = useMemo(() => {
    if (!formData.clinicId) return doctors;
    const clinic = clinics.find(
      (item) => String(item.id) === String(formData.clinicId)
    );
    return doctors.filter(
      (doctor) =>
        (doctor.clinicId != null &&
          String(doctor.clinicId) === String(formData.clinicId)) ||
        (clinic && doctor.clinic === clinic.name)
    );
  }, [doctors, clinics, formData.clinicId]);

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appointments.filter((item) => {
      const matchesStatus =
        statusFilter === "All" || item.status === statusFilter;
      const matchesQuery =
        !q ||
        item.patient.toLowerCase().includes(q) ||
        item.doctor.toLowerCase().includes(q) ||
        item.clinic.toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [appointments, searchQuery, statusFilter]);

  const handleDoctorChange = (value) => {
    const doctor = doctors.find((item) => String(item.id) === String(value));
    setFormData((prev) => ({
      ...prev,
      doctorId: value,
      clinicId:
        doctor && doctor.clinicId != null ? String(doctor.clinicId) : "",
      timeSlot: "",
    }));
    setSlots([]);
    setSlotsLoading(Boolean(value && formData.date));
  };

  const handleClinicChange = (value) => {
    setFormData((prev) => {
      const clinic = clinics.find(
        (item) => String(item.id) === String(value)
      );
      const matches = doctors.filter(
        (doctor) =>
          !value ||
          (doctor.clinicId != null &&
            String(doctor.clinicId) === String(value)) ||
          (clinic && doctor.clinic === clinic.name)
      );
      const keepDoctor = matches.some(
        (doctor) => String(doctor.id) === String(prev.doctorId)
      );
      return {
        ...prev,
        clinicId: value,
        doctorId: keepDoctor ? prev.doctorId : matches[0] ? String(matches[0].id) : "",
        timeSlot: "",
      };
    });
    setSlots([]);
    setSlotsLoading(false);
  };

  const handleDateChange = (value) => {
    setFormData((prev) => ({ ...prev, date: value, timeSlot: "" }));
    setSlots([]);
    setSlotsLoading(Boolean(formData.doctorId && value));
  };

  const handleAddAppointment = async (e) => {
    e.preventDefault();
    if (saving) return;

    const { patientId, doctorId, date, timeSlot } = formData;
    if (!patientId || !doctorId || !date || !timeSlot) {
      setError("Select a patient, doctor, date, and time slot.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const created = await adminAppointmentsApi.create({
        patientId,
        doctorId: Number(doctorId),
        date,
        timeSlot,
      });

      setAppointments((prev) => {
        const normalized = normalizeAppointment(created);
        return normalized ? [normalized, ...prev] : prev;
      });
      setNotice("Appointment created successfully.");
      setFormData(EMPTY_FORM);
      setSlots([]);
      setShowForm(false);
    } catch (err) {
      setError(err.message || "Could not create the appointment.");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (appointment, nextStatus) => {
    if (busyId) return;
    setBusyId(String(appointment.id));
    setError("");
    setNotice("");

    try {
      const updated = await adminAppointmentsApi.updateStatus(
        appointment.id,
        nextStatus
      );
      setAppointments((prev) =>
        prev.map((item) =>
          String(item.id) === String(appointment.id)
            ? normalizeAppointment(updated) || item
            : item
        )
      );
      setNotice(
        `Appointment ${nextStatus === "cancelled" ? "cancelled" : "confirmed"} successfully.`
      );
    } catch (err) {
      setError(err.message || "Could not update the appointment status.");
    } finally {
      setBusyId("");
    }
  };

  const handleDelete = async (appointment) => {
    if (busyId) return;
    if (!window.confirm("Delete this appointment permanently?")) return;

    setBusyId(String(appointment.id));
    setError("");
    setNotice("");

    try {
      await adminAppointmentsApi.remove(appointment.id);
      setAppointments((prev) =>
        prev.filter((item) => String(item.id) !== String(appointment.id))
      );
      setNotice("Appointment deleted successfully.");
    } catch (err) {
      setError(err.message || "Could not delete the appointment.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <div>
      <header className="d-flex justify-content-between align-items-center bg-white px-4 py-3 rounded-4 shadow-sm mb-4 flex-wrap gap-3">
        <div>
          <h1 className="h4 fw-bold text-dark mb-0">Appointments Schedule</h1>
          <p className="text-muted small mb-0">
            Comprehensive schedule management across all clinics and doctors.
          </p>
        </div>
        <div className="d-flex align-items-center gap-3 admin-page-controls">
          <input
            type="text"
            placeholder="Search appointment..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="form-control form-control-sm"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="form-select form-select-sm w-auto"
          >
            <option value="All">All Statuses</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Rescheduled">Rescheduled</option>
            <option value="Cancelled">Cancelled</option>
          </select>
          <select
            value={formData.clinicId}
            onChange={(e) => handleClinicChange(e.target.value)}
            className="form-select form-select-sm w-auto ms-2"
          >
            <option value="">All clinics</option>
            {clinics.map((clinic) => (
              <option key={clinic.id} value={clinic.id}>
                {clinic.name}
              </option>
            ))}
          </select>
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
          onSubmit={handleAddAppointment}
          className="card custom-card p-4 mb-4"
        >
          <h5 className="fw-bold text-dark mb-3">Schedule New Appointment</h5>
          <div className="row g-3">
            <div className="col-md-3">
              <select
                value={formData.patientId}
                onChange={(e) =>
                  setFormData({ ...formData, patientId: e.target.value })
                }
                className="form-select"
                required
              >
                <option value="">
                  {patients.length ? "Select patient" : "No registered patients"}
                </option>
                {patients.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.name} ({patient.email})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <select
                value={formData.doctorId}
                onChange={(e) => handleDoctorChange(e.target.value)}
                className="form-select"
                required
              >
                <option value="">
                  {filteredDoctors.length ? "Select doctor" : "No doctors available"}
                </option>
                {filteredDoctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name} — {doctor.specialty}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <select
                value={formData.clinicId}
                onChange={(e) => handleClinicChange(e.target.value)}
                className="form-select"
              >
                <option value="">All clinics</option>
                {clinics.map((clinic) => (
                  <option key={clinic.id} value={clinic.id}>
                    {clinic.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <input
                type="date"
                className="form-control mb-2"
                value={formData.date}
                min={todayIsoDate()}
                onChange={(e) => handleDateChange(e.target.value)}
                required
              />
              <select
                value={formData.timeSlot}
                onChange={(e) =>
                  setFormData({ ...formData, timeSlot: e.target.value })
                }
                className="form-select"
                disabled={!formData.doctorId || !formData.date || slotsLoading}
                required
              >
                <option value="">
                  {slotsLoading
                    ? "Loading slots..."
                    : !formData.doctorId || !formData.date
                      ? "Select doctor & date"
                      : slots.length
                        ? "Select time slot"
                        : "No slots available"}
                </option>
                {slots.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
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
              {saving ? "Saving..." : "Save Appointment"}
            </button>
          </div>
        </form>
      )}

      <div className="card custom-card p-4">
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h5 className="fw-bold text-dark mb-0">Appointments List</h5>
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="btn btn-teal btn-sm px-3 py-2 d-inline-flex align-items-center gap-2"
          >
            <Plus size={16} />
            <span>New Appointment</span>
          </button>
        </div>

        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light text-secondary small text-uppercase">
              <tr>
                <th>Queue</th>
                <th>Patient</th>
                <th>Doctor</th>
                <th>Clinic</th>
                <th>Date &amp; Time</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="text-center text-muted py-4">
                    Loading appointments...
                  </td>
                </tr>
              ) : filteredAppointments.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center text-muted py-4">
                    No matching appointments found.
                  </td>
                </tr>
              ) : (
                filteredAppointments.map((item) => (
                  <tr key={item.id}>
                    <td className="fw-bold text-dark">{item.queueNo}</td>
                    <td className="fw-semibold text-dark">{item.patient}</td>
                    <td>{item.doctor}</td>
                    <td>{item.clinic}</td>
                    <td>{item.dateTime}</td>
                    <td>
                      <span
                        className={`badge px-3 py-2 rounded-pill ${
                          STATUS_BADGES[item.rawStatus] || STATUS_BADGES.confirmed
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <div className="d-flex align-items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(item, "confirmed")}
                          className="btn btn-sm text-success"
                          title="Confirm Appointment"
                          disabled={
                            busyId === String(item.id) ||
                            item.rawStatus === "confirmed"
                          }
                        >
                          <CheckCircle size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(item, "cancelled")}
                          className="btn btn-sm text-warning"
                          title="Cancel Appointment"
                          disabled={
                            busyId === String(item.id) ||
                            item.rawStatus === "cancelled"
                          }
                        >
                          <XCircle size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="btn btn-sm text-danger"
                          title="Delete Appointment"
                          disabled={busyId === String(item.id)}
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
