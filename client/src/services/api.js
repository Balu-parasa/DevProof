const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

function getToken() {
  return localStorage.getItem('devproof_token');
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers
  };

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.message || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return data;
}

export const authApi = {
  register: (email, password) =>
    request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    }),
  login: (email, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    }),
  me: () => request('/api/auth/me')
};

export const entriesApi = {
  list: () => request('/api/entries'),
  get: (id) => request(`/api/entries/${id}`),
  create: (payload) =>
    request('/api/entries', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  update: (id, payload) =>
    request(`/api/entries/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),
  remove: (id) =>
    request(`/api/entries/${id}`, {
      method: 'DELETE'
    }),
  confirm: (id, findingNotes = []) =>
    request(`/api/entries/${id}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ findingNotes })
    }),
  bulkConfirm: (ids) =>
    request('/api/entries/bulk-confirm', {
      method: 'POST',
      body: JSON.stringify({ ids })
    })
};

export const testcasesApi = {
  list: (entryId) => request(`/api/entries/${entryId}/testcases`),
  create: (entryId, payload) =>
    request(`/api/entries/${entryId}/testcases`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  update: (entryId, id, payload) =>
    request(`/api/entries/${entryId}/testcases/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),
  remove: (entryId, id) =>
    request(`/api/entries/${entryId}/testcases/${id}`, {
      method: 'DELETE'
    })
};
