import { API_BASE_URL } from './apiConfig';
import { getAuthToken } from '../utils/patientAuth';

async function request(endpoint, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    const networkError = new Error('Could not reach the DocFinder server.');
    networkError.isNetworkError = true;
    throw networkError;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.payload = data;
    throw error;
  }
  return data;
}

export const clinicManagerApi = {
  getClinic: async () => {
    const data = await request('/clinic-manager/clinic');
    return data.clinic || data;
  },

  updateClinic: async (payload) => {
    const data = await request('/clinic-manager/clinic', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return data.clinic || data;
  },

  getOverview: async (date) => {
    const query = date ? `?date=${encodeURIComponent(date)}` : '';
    return request(`/clinic-manager/overview${query}`);
  },

  getDoctors: async () => {
    const data = await request('/clinic-manager/doctors');
    return {
      doctors: Array.isArray(data.doctors) ? data.doctors : [],
      clinic: data.clinic || null,
    };
  },

  updateDoctorShift: async (doctorId, payload) => {
    const data = await request(`/clinic-manager/doctors/${doctorId}/shift`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return data.doctor || data;
  },

  getAppointments: async ({ date, doctorId, status } = {}) => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    if (doctorId) params.set('doctorId', doctorId);
    if (status) params.set('status', status);
    const query = params.toString();
    const data = await request(
      `/clinic-manager/appointments${query ? `?${query}` : ''}`
    );
    return {
      appointments: Array.isArray(data.appointments) ? data.appointments : [],
      clinic: data.clinic || null,
    };
  },

  updateAppointmentStatus: async (appointmentId, status) => {
    const data = await request(
      `/clinic-manager/appointments/${appointmentId}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    );
    return data;
  },

  createWalkIn: async (payload) => {
    return request('/clinic-manager/walk-ins', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  affiliateDoctor: async (doctorId) => {
    const data = await request(`/clinic-manager/doctors/${doctorId}/affiliate`, {
      method: 'PATCH',
    });
    return data.doctor || data;
  },
};
