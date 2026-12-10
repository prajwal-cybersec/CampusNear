import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true); // true while we ask the server "who am I?"

  // When the app opens, ask the backend whether we are already logged in
  useEffect(() => {
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        if (res.data.user) {
          localStorage.setItem('campusnear_registered', 'true');
        }
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    setUser(res.data.user);
    if (res.data.user) {
      localStorage.setItem('campusnear_registered', 'true');
    }
    return res.data.user;
  }

  async function register(data) {
    const res = await api.post('/auth/register', data);
    setUser(res.data.user);
    if (res.data.user) {
      localStorage.setItem('campusnear_registered', 'true');
    }
    return res.data.user;
  }

  async function logout() {
    await api.post('/auth/logout');
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
