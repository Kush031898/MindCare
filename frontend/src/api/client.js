const API_BASE = '/api';

export function getToken() {
  return localStorage.getItem('mindcare_token') || '';
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('mindcare_token', token);
  } else {
    localStorage.removeItem('mindcare_token');
  }
}

export async function apiFetch(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(payload.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return payload;
}

export const api = {
  login: (email, password) =>
    apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (data) =>
    apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  me: () => apiFetch('/auth/me'),
  overview: () => apiFetch('/overview'),
  eda: () => apiFetch('/eda'),
  bandPower: (sampleId = '') =>
    apiFetch(`/eeg/band-power${sampleId ? `?sample_id=${encodeURIComponent(sampleId)}` : ''}`),
  coherence: (band = 'C.alpha', sampleId = '') =>
    apiFetch(`/eeg/coherence?band=${encodeURIComponent(band)}${sampleId ? `&sample_id=${encodeURIComponent(sampleId)}` : ''}`),
  pca: (task = 'bipolar_vs_healthy', eegOnly = false, topK = 30) =>
    apiFetch(`/features/pca?task=${encodeURIComponent(task)}&eeg_only=${eegOnly}&top_k=${topK}`),
  modelComparison: (task = 'bipolar_vs_healthy', eegOnly = false) =>
    apiFetch(`/models/comparison?task=${encodeURIComponent(task)}&eeg_only=${eegOnly}`),
  retrainModels: (payload) =>
    apiFetch('/models/retrain', { method: 'POST', body: JSON.stringify(payload) }),
  retrainStatus: () => apiFetch('/models/retrain/status'),
  samples: () => apiFetch('/screenings/samples'),
  runScreening: (payload) =>
    apiFetch('/screenings/run', { method: 'POST', body: JSON.stringify(payload) }),
  screenings: () => apiFetch('/screenings'),
  screeningDetail: (id) => apiFetch(`/screenings/${id}`),
  reviewScreening: (id, payload) =>
    apiFetch(`/screenings/${id}/review`, { method: 'PATCH', body: JSON.stringify(payload) }),
  patients: () => apiFetch('/patients'),
  createPatient: (payload) =>
    apiFetch('/patients', { method: 'POST', body: JSON.stringify(payload) }),
  mdqList: () => apiFetch('/mdq'),
  submitMdq: (payload) =>
    apiFetch('/mdq', { method: 'POST', body: JSON.stringify(payload) }),
  moodList: (patientId = '') =>
    apiFetch(`/mood${patientId ? `?patient_id=${encodeURIComponent(patientId)}` : ''}`),
  addMood: (payload) =>
    apiFetch('/mood', { method: 'POST', body: JSON.stringify(payload) }),
};
