import axios from 'axios';

// Backend adresinizi buraya girin
// Telefonda test ederken bilgisayarınızın IP adresini kullanın (örn: 192.168.1.x)
const BASE_URL = 'http://192.168.0.18:8000';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 60000,
});

export const stockService = {
  getAllStocks: () => api.get('/api/stocks'),
  getStock: (symbol) => api.get(`/api/stocks/${symbol}`),
  getBuySignals: () => api.get('/api/signals/buy'),
  getSellSignals: () => api.get('/api/signals/sell'),
  getTopOpportunities: () => api.get('/api/top-opportunities'),
};

export default api;
