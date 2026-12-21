import axios from 'axios';

export const TOKEN_KEY = 'taskboard_token';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const serverError = error.response?.data?.error;
    const message = serverError?.message || error.message || 'Something went wrong';
    const enhanced = new Error(message);
    enhanced.status = error.response?.status;
    enhanced.code = serverError?.code;
    enhanced.details = serverError?.details || null;
    return Promise.reject(enhanced);
  }
);

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data.data),
  me: () => api.get('/auth/me').then((r) => r.data.data),
};

export const projectApi = {
  list: () => api.get('/projects').then((r) => r.data.data.projects),
  create: (payload) => api.post('/projects', payload).then((r) => r.data.data.project),
  get: (projectId) => api.get(`/projects/${projectId}`).then((r) => r.data.data.project),
  update: (projectId, payload) =>
    api.patch(`/projects/${projectId}`, payload).then((r) => r.data.data.project),
  remove: (projectId) => api.delete(`/projects/${projectId}`).then((r) => r.data.data),
  listMembers: (projectId) =>
    api.get(`/projects/${projectId}/members`).then((r) => r.data.data.members),
  inviteMember: (projectId, email) =>
    api.post(`/projects/${projectId}/members`, { email }).then((r) => r.data.data.member),
  removeMember: (projectId, userId) =>
    api.delete(`/projects/${projectId}/members/${userId}`).then((r) => r.data.data),
};

export const taskApi = {
  list: (projectId, params = {}) =>
    api.get(`/projects/${projectId}/tasks`, { params }).then((r) => r.data.data.tasks),
  create: (projectId, payload) =>
    api.post(`/projects/${projectId}/tasks`, payload).then((r) => r.data.data.task),
  update: (projectId, taskId, payload) =>
    api.patch(`/projects/${projectId}/tasks/${taskId}`, payload).then((r) => r.data.data.task),
  move: (projectId, taskId, payload) =>
    api.patch(`/projects/${projectId}/tasks/${taskId}/move`, payload).then((r) => r.data.data.task),
  remove: (projectId, taskId) =>
    api.delete(`/projects/${projectId}/tasks/${taskId}`).then((r) => r.data.data),
};

export const commentApi = {
  list: (projectId, taskId) =>
    api
      .get(`/projects/${projectId}/tasks/${taskId}/comments`)
      .then((r) => r.data.data.comments),
  create: (projectId, taskId, body) =>
    api
      .post(`/projects/${projectId}/tasks/${taskId}/comments`, { body })
      .then((r) => r.data.data.comment),
  update: (projectId, taskId, commentId, body) =>
    api
      .patch(`/projects/${projectId}/tasks/${taskId}/comments/${commentId}`, { body })
      .then((r) => r.data.data.comment),
  remove: (projectId, taskId, commentId) =>
    api
      .delete(`/projects/${projectId}/tasks/${taskId}/comments/${commentId}`)
      .then((r) => r.data.data),
};

export const activityApi = {
  list: (projectId, params = {}) =>
    api.get(`/projects/${projectId}/activity`, { params }).then((r) => r.data.data),
};

export default api;
