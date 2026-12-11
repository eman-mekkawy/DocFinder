import { saveAuthSession as persistAuthSession } from '../utils/patientAuth';
import { API_BASE_URL } from './apiConfig';

async function authRequest(endpoint, body) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export function saveAuthSession(data) {
  persistAuthSession({ user: data?.user, token: data?.token });
  return data;
}

export async function apiLogin({ email, password }) {
  const data = await authRequest("/auth/login", { email, password });
  saveAuthSession(data);
  return data;
}

export async function apiRegister(payload) {
  const data = await authRequest("/auth/register", payload);
  saveAuthSession(data);
  return data;
}