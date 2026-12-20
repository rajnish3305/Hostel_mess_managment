import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';
export const TOKEN_STORAGE_KEY = 'shms_access_token';

let onUnauthorized = null;
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

export const apiClient = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const isLoginCall = error?.config?.url?.includes('/auth/login');
    if (status === 401 && !isLoginCall && typeof onUnauthorized === 'function') {
      onUnauthorized();
    }
    return Promise.reject(error);
  }
);

export const fetchHealthStatus = async () => {
  try {
    const response = await apiClient.get('/health');
    return { reachable: true, statusCode: response.status, data: response.data };
  } catch (error) {
    if (error.response) {
      return {
        reachable: true,
        statusCode: error.response.status,
        data: error.response.data,
      };
    }
    return {
      reachable: false,
      statusCode: null,
      error: error.message || 'Unable to reach backend API',
    };
  }
};

export const authApi = {
  login: (payload) => apiClient.post('/auth/login', payload),
  me: () => apiClient.get('/auth/me'),
  logout: () => apiClient.post('/auth/logout'),
  changePassword: (payload) => apiClient.post('/auth/change-password', payload),
};

export const hostelsApi = {
  list: () => apiClient.get('/hostels'),
  create: (payload) => apiClient.post('/hostels', payload),
  update: (hostelId, payload) => apiClient.patch(`/hostels/${hostelId}`, payload),
};

export const messesApi = {
  list: (params) => apiClient.get('/messes', { params }),
  update: (messId, payload) => apiClient.patch(`/messes/${messId}`, payload),
};

export const usersApi = {
  list: (params) => apiClient.get('/users', { params }),
  create: (payload) => apiClient.post('/users', payload),
  updateStatus: (userId, isActive) =>
    apiClient.patch(`/users/${userId}/status`, { isActive }),
};

export const studentsApi = {
  me: () => apiClient.get('/students/me'),
  list: (params) => apiClient.get('/students', { params }),
  create: (payload) => apiClient.post('/students', payload),
  update: (studentId, payload) => apiClient.patch(`/students/${studentId}`, payload),
  transfer: (studentId, payload) =>
    apiClient.post(`/students/${studentId}/transfer`, payload),
};

export const menusApi = {
  getWeekly: (params) => apiClient.get('/menus', { params }),
  upsertSlot: (payload) => apiClient.put('/menus/slot', payload),
  removeSlot: (menuId) => apiClient.delete(`/menus/${menuId}`),
};

export const mealsApi = {
  my: (params) => apiClient.get('/meals/my', { params }),
  optOut: (payload) => apiClient.post('/meals/opt-out', payload),
  bulkAttendance: (payload) => apiClient.post('/meals/attendance/bulk', payload),
  listAttendance: (params) => apiClient.get('/meals/attendance', { params }),
  summary: (params) => apiClient.get('/meals/summary', { params }),
};

export const inventoryApi = {
  list: (params) => apiClient.get('/inventory', { params }),
  create: (payload) => apiClient.post('/inventory', payload),
  update: (itemId, payload) => apiClient.patch(`/inventory/${itemId}`, payload),
  recordMovement: (itemId, payload) =>
    apiClient.post(`/inventory/${itemId}/movements`, payload),
  movements: (params) => apiClient.get('/inventory/movements', { params }),
};

export const expensesApi = {
  list: (params) => apiClient.get('/expenses', { params }),
  create: (payload) => apiClient.post('/expenses', payload),
  void: (expenseId, reason) =>
    apiClient.post(`/expenses/${expenseId}/void`, { reason }),
  summary: (params) => apiClient.get('/expenses/summary', { params }),
};

export const billingApi = {
  my: () => apiClient.get('/billing/my'),
  list: (params) => apiClient.get('/billing', { params }),
  generateMonthly: (payload) => apiClient.post('/billing/generate-monthly', payload),
  create: (payload) => apiClient.post('/billing', payload),
  void: (billId, reason) => apiClient.post(`/billing/${billId}/void`, { reason }),
};

export const paymentsApi = {
  my: () => apiClient.get('/payments/my'),
  list: (params) => apiClient.get('/payments', { params }),
  record: (payload) => apiClient.post('/payments', payload),
  reverse: (paymentId, reason) =>
    apiClient.post(`/payments/${paymentId}/reverse`, { reason }),
};

export const financeApi = {
  myLedger: (params) => apiClient.get('/finance/my-ledger', { params }),
  studentLedger: (studentId, params) =>
    apiClient.get(`/finance/students/${studentId}/ledger`, { params }),
  adjust: (payload) => apiClient.post('/finance/adjustments', payload),
  dues: (params) => apiClient.get('/finance/dues', { params }),
  summary: (params) => apiClient.get('/finance/reports/summary', { params }),
  reconcile: (params) => apiClient.get('/finance/reconcile', { params }),
};
