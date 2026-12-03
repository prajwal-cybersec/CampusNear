import axios from 'axios';

// Normalize optional VITE_API_URL (append /api if omitted and strip trailing slashes)
const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const baseURL = rawApiUrl
  ? rawApiUrl.endsWith('/api')
    ? rawApiUrl
    : `${rawApiUrl}/api`
  : '/api';

// One shared axios setup. withCredentials sends the login cookie with every request.
// In dev, relative '/api' routes through Vite's local proxy so mobile phones
// on the same Wi-Fi can communicate with the backend seamlessly.
const api = axios.create({
  baseURL,
  withCredentials: true,
});

export default api;
