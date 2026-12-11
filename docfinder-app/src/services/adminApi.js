import { API_BASE_URL } from "./apiConfig";
import { getAuthToken } from "../utils/patientAuth";

async function request(endpoint, options = {}) {
  const token = getAuthToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.error || `Request failed (${response.status})`);
  }

  return response.json();
}

function clinicNumericId(clinic) {
  const id = clinic?.id;
  return id != null && Number.isFinite(Number(id)) ? Number(id) : null;
}

// The clinics collection can contain legacy documents without a numeric `id`
// that duplicate a seeded clinic by name. Keep one entry per name, preferring
// the canonical record that has a numeric id.
function dedupeClinics(list) {
  const byName = new Map();
  (list || []).forEach((clinic) => {
    const name = String(clinic?.name || clinic?.clinicName || "").trim();
    if (!name) return;
    const key = name.toLowerCase();
    const numericId = clinicNumericId(clinic);
    const existing = byName.get(key);
    if (!existing) {
      byName.set(key, { clinic, numericId });
      return;
    }
    if (numericId != null && existing.numericId == null) {
      byName.set(key, { clinic, numericId });
    }
  });
  return Array.from(byName.values()).map(({ clinic, numericId }) => ({
    ...clinic,
    id: numericId != null ? numericId : clinic.id ?? clinic._id ?? clinic.name,
  }));
}

export const clinicsApi = {
  getAll: async () => {
    const data = await request("/clinics");
    const list = Array.isArray(data) ? data : data.clinics || [];
    return dedupeClinics(list);
  },
  getById: async (id) => {
    const data = await request(`/clinics/${id}`);
    return data.clinic || data;
  },
  create: async (payload) => {
    const data = await request("/clinics", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return data.clinic || data;
  },
  remove: async (id) => {
    return request(`/clinics/${id}`, {
      method: "DELETE",
    });
  },
};

export const clinicsAdminApi = {
  getAll: async () => {
    const data = await request("/admin/clinics");
    return Array.isArray(data) ? data : data.clinics || [];
  },
  getPending: async () => {
    const data = await request("/admin/clinics/pending");
    return Array.isArray(data) ? data : data.clinics || [];
  },
  approve: async (id) => {
    const data = await request(`/admin/clinics/${id}/approve`, {
      method: "PATCH",
    });
    return data.clinic || data;
  },
  reject: async (id) => {
    const data = await request(`/admin/clinics/${id}/reject`, {
      method: "PATCH",
    });
    return data.clinic || data;
  },
};

export const dashboardApi = {
  getStats: async () => request("/admin/dashboard-stats"),
};

export const teamApi = {
  getAll: async () => {
    const data = await request("/admin/team");
    return Array.isArray(data) ? data : data.admins || [];
  },
  create: async (payload) => {
    const data = await request("/admin/team", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return data.admin || data;
  },
  update: async (id, payload) => {
    const data = await request(`/admin/team/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return data.admin || data;
  },
  remove: async (id) => {
    return request(`/admin/team/${id}`, { method: "DELETE" });
  },
};

export const patientsApi = {
  getAll: async () => {
    const data = await request("/admin/patients");
    return Array.isArray(data) ? data : data.patients || [];
  },
  getById: async (id) => {
    const data = await request(`/admin/patients/${id}`);
    return {
      patient: data.patient || data,
      appointments: Array.isArray(data.appointments) ? data.appointments : [],
    };
  },
  create: async (payload) => {
    return request("/admin/patients", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  remove: async (id) => {
    return request(`/admin/patients/${id}`, { method: "DELETE" });
  },
};

export const adminAppointmentsApi = {
  getAll: async () => {
    const data = await request("/admin/appointments");
    return Array.isArray(data) ? data : data.appointments || [];
  },
  create: async (payload) => {
    const data = await request("/admin/appointments", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return data.appointment || data;
  },
  updateStatus: async (id, status) => {
    const data = await request(`/admin/appointments/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    return data.appointment || data;
  },
  remove: async (id) => {
    return request(`/admin/appointments/${id}`, { method: "DELETE" });
  },
};

export const doctorsApi = {
  getApproved: async () => {
    const data = await request("/doctors");
    return Array.isArray(data) ? data : data.doctors || [];
  },
  getPending: async () => {
    const data = await request("/doctors/pending");
    return Array.isArray(data) ? data : data.doctors || [];
  },
  approve: async (id) => {
    const data = await request(`/doctors/${id}/approve`, {
      method: "PATCH",
    });
    return data.doctor || data;
  },
  create: async (payload) => {
    const data = await request("/doctors", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return data.doctor || data;
  },
  remove: async (id) => {
    return request(`/doctors/${id}`, { method: "DELETE" });
  },
};