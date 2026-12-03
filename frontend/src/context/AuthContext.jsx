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

  // Step 1 of email-first registration: send 6-digit code to email
  async function startRegistration(email) {
    const res = await api.post('/auth/start-registration', { email });
    return res.data;
  }

  // Step 2 of email-first registration: confirm 6-digit code (sets httpOnly reg_verified cookie)
  async function confirmRegistrationEmail(email, code) {
    const res = await api.post('/auth/confirm-registration-email', { email, code });
    return res.data;
  }

  async function resendRegistrationCode(email) {
    const res = await api.post('/auth/resend-registration-code', { email });
    return res.data;
  }

  // Step 3 of email-first registration: create account & log in after email is verified
  async function register(data) {
    const res = await api.post('/auth/register', data);
    setUser(res.data.user);
    if (res.data.user) {
      localStorage.setItem('campusnear_registered', 'true');
    }
    return res.data.user;
  }

  // Completing verification for an existing unverified account logging in
  async function verifyEmail(email, code) {
    const res = await api.post('/auth/verify-email', { email, code });
    setUser(res.data.user);
    if (res.data.user) {
      localStorage.setItem('campusnear_registered', 'true');
    }
    return res.data.user;
  }

  async function resendCode(email) {
    const res = await api.post('/auth/resend-code', { email });
    return res.data;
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
        startRegistration,
        confirmRegistrationEmail,
        resendRegistrationCode,
        register,
        verifyEmail,
        resendCode,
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
