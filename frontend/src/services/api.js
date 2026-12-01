import axios from 'axios';

// API base URL:
//  • REACT_APP_API_URL if it was set at build time
//  • opened directly on the dev/serve port (:3000)  -> backend on :8000
//  • otherwise (served through nginx on :80/:443 or a real domain) -> same-origin '/api'
const BASE_URL =
  process.env.REACT_APP_API_URL ||
  (window.location.port === '3000'
    ? `${window.location.protocol}//${window.location.hostname}:8000/api`
    : '/api');

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const refresh = localStorage.getItem('refresh_token');
        const { data } = await axios.post(`${BASE_URL}/auth/token/refresh/`, { refresh });
        localStorage.setItem('access_token', data.access);
        original.headers.Authorization = `Bearer ${data.access}`;
        return api(original);
      } catch {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login:          (email, password) => api.post('/auth/login/', { email, password }),
  register:       (data)            => api.post('/auth/register/', data),
  me:             ()                => api.get('/auth/me/'),
  updateMe:       (data)            => api.patch('/auth/me/', data),
  changePassword: (data)            => api.post('/auth/change-password/', data),
};

export const projectsAPI = {
  list:            (params)       => api.get('/projects/', { params }),
  create:          (data)         => api.post('/projects/', data),
  get:             (id)           => api.get(`/projects/${id}/`),
  update:          (id, data)     => api.patch(`/projects/${id}/`, data),
  delete:          (id)           => api.delete(`/projects/${id}/`),
  updateStatus:    (id, status)   => api.patch(`/projects/${id}/status/`, { status }),
  uploadPhoto:     (id, fd)       => api.post(`/projects/${id}/photos/`, fd, { headers:{'Content-Type':'multipart/form-data'} }),
  getMilestones:   (pid)          => api.get(`/projects/${pid}/milestones/`),
  createMilestone: (pid, data)    => api.post(`/projects/${pid}/milestones/`, data),
  updateMilestone: (id, data)     => api.patch(`/projects/milestones/${id}/`, data),
  submitMilestone: (id, notes)    => api.post(`/projects/milestones/${id}/submit/`, { notes }),
  approveMilestone:(id)           => api.post(`/projects/milestones/${id}/approve/`),
  getChangeOrders: (pid)          => api.get(`/projects/${pid}/change-orders/`),
  createChangeOrder:(pid, data)   => api.post(`/projects/${pid}/change-orders/`, data),
};

export const designsAPI = {
  list:    (params)          => api.get('/designs/', { params }),
  create:  (data)            => api.post('/designs/', data),
  get:     (id)              => api.get(`/designs/${id}/`),
  update:  (id, data)        => api.patch(`/designs/${id}/`, data),
  approve: (id, feedback)    => api.post(`/designs/${id}/approve/`, { feedback }),
  reject:  (id, notes)       => api.post(`/designs/${id}/reject/`, { notes }),
};

export const contractorsAPI = {
  list:            (params) => api.get('/contractors/profiles/', { params }),
  get:             (id)     => api.get(`/contractors/profiles/${id}/`),
  myProfile:       ()       => api.get('/contractors/profiles/me/'),
  updateMyProfile: (data)   => api.patch('/contractors/profiles/me/', data),
  listBids:        (params) => api.get('/contractors/bids/', { params }),
  createBid:       (data)   => api.post('/contractors/bids/', data),
  acceptBid:       (id)     => api.post(`/contractors/bids/${id}/accept/`),
  getReviews:      (cid)    => api.get(`/contractors/${cid}/reviews/`),
};

export const paymentsAPI = {
  list:          (params) => api.get('/payments/', { params }),
  createIntent:  (mid)    => api.post('/payments/create-intent/', { milestone_id: mid }),
  releasePayment:(mid)    => api.post(`/payments/milestones/${mid}/release/`),
  summary:       ()       => api.get('/payments/summary/'),
};

export const aiDesignAPI = {
  // design_type: 'interior' | 'exterior' | 'floor'
  generate:           (data)              => api.post('/ai/generate/', data),
  history:            (params)            => api.get('/ai/history/', { params }),
  saved:              ()                  => api.get('/ai/saved/'),
  get:                (id)                => api.get(`/ai/${id}/`),
  save:               (id, data)          => api.post(`/ai/${id}/save/`, data),
  delete:             (id)                => api.delete(`/ai/${id}/`),
  refinePrompt:       (id)                => api.post(`/ai/${id}/refine-prompt/`),
  checkCompatibility: (ai_id, project_id) => api.post('/ai/compatibility/', { ai_request_id: ai_id, project_id }),

  // Shortcuts by type
  generateInterior: (data) => api.post('/ai/generate/', { ...data, design_type:'interior' }),
  generateExterior: (data) => api.post('/ai/generate/', { ...data, design_type:'exterior' }),
  generateFloor:    (data) => api.post('/ai/generate/', { ...data, design_type:'floor' }),
};

export const room3dAPI = {
  getFurniture:  (params)        => api.get('/room3d/furniture/', { params }),
  getCategories: ()              => api.get('/room3d/furniture/categories/'),
  listDesigns:   (params)        => api.get('/room3d/designs/', { params }),
  createDesign:  (data)          => api.post('/room3d/designs/', data),
  getDesign:     (id)            => api.get(`/room3d/designs/${id}/`),
  updateDesign:  (id, data)      => api.patch(`/room3d/designs/${id}/`, data),
  deleteDesign:  (id)            => api.delete(`/room3d/designs/${id}/`),
  saveLayout:    (did, data)     => api.post(`/room3d/designs/${did}/save-layout/`, data),
  placeItem:     (did, data)     => api.post(`/room3d/designs/${did}/items/`, data),
  updateItem:    (iid, data)     => api.patch(`/room3d/items/${iid}/`, data),
  removeItem:    (iid)           => api.delete(`/room3d/items/${iid}/remove/`),
  generatePrompt:(did)           => api.post(`/room3d/designs/${did}/generate-prompt/`),
  seed:          ()              => api.post('/room3d/seed/'),
};

// ── Floor plan: 2-step flow (upload+analyze -> describe+generate) ─────
const AI_TIMEOUT = 180000; // Claude can take a while on large plans

export const redesignAPI = {
  redesign: (data) => api.post('/room3d/interior/redesign/', data, { timeout: AI_TIMEOUT }),
};
export const floorPlanAPI = {
  list:     ()         => api.get('/ai/floor-plans/'),
  get:      (id)       => api.get(`/ai/floor-plans/${id}/`),
  create:   (formData) => api.post('/ai/floor-plans/', formData, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: AI_TIMEOUT }),
  analyze:  (id)       => api.post(`/ai/floor-plans/${id}/analyze/`, {}, { timeout: AI_TIMEOUT }),
  generate: (id, data) => api.post(`/ai/floor-plans/${id}/generate/`, data, { timeout: AI_TIMEOUT }),
  delete:   (id)       => api.delete(`/ai/floor-plans/${id}/`),
};

// ── 3D exterior designer (saved designs) ─────────────────────────────
export const exterior3dAPI = {
  list:   ()         => api.get('/room3d/exterior/'),
  get:    (id)       => api.get(`/room3d/exterior/${id}/`),
  create: (data)     => api.post('/room3d/exterior/', data),
  update: (id, data) => api.put(`/room3d/exterior/${id}/`, data),
  delete: (id)       => api.delete(`/room3d/exterior/${id}/`),
  analyzePhoto: (data) => api.post('/room3d/exterior/analyze-photo/', data, { timeout: AI_TIMEOUT }),
  share:   (id, body = {}) => api.post(`/room3d/exterior/${id}/share/`, body),
  unshare: (id)            => api.delete(`/room3d/exterior/${id}/share/`),
};

// ── 3D interior designer (saved homes: rooms, finishes, furniture, prices) ──
export const interior3dAPI = {
  list:         ()         => api.get('/room3d/interior/'),
  get:          (id)       => api.get(`/room3d/interior/${id}/`),
  create:       (data)     => api.post('/room3d/interior/', data),
  update:       (id, data) => api.put(`/room3d/interior/${id}/`, data),
  delete:       (id)       => api.delete(`/room3d/interior/${id}/`),
  analyzePhoto: (data)     => api.post('/room3d/interior/analyze-photo/', data, { timeout: AI_TIMEOUT }),
  share:        (id, body = {}) => api.post(`/room3d/interior/${id}/share/`, body),
  unshare:      (id)       => api.delete(`/room3d/interior/${id}/share/`),
};

// ── client proposals: public secret link, no login ──────────────────
export const proposalAPI = {
  get:     (token)       => api.get(`/room3d/proposal/${token}/`),
  respond: (token, data) => api.post(`/room3d/proposal/${token}/respond/`, data),
};

// ── AI → 3D design (interior rooms or exterior house from a brief) ──
export const ai3dAPI = {
  design: (data) => api.post('/room3d/ai-design/', data, { timeout: AI_TIMEOUT }),
};

export default api;
