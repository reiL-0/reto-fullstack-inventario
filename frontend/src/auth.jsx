// Sesión del usuario: token JWT en localStorage + contexto React para toda la app
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

export async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Error ${res.status}`), { status: res.status });
  return data;
}

// Lee la expiración (exp) del payload del JWT. Solo para la UI: la validez real la decide el backend.
const expira = (token) => { try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch { return 0; } };

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => {
    const s = JSON.parse(localStorage.getItem('session') || 'null');
    return s && expira(s.token) > Date.now() ? s : null;
  });

  const logout = useCallback(() => { localStorage.removeItem('session'); setSession(null); }, []);
  const login = useCallback(({ token, user }) => {
    const s = { token, user };
    localStorage.setItem('session', JSON.stringify(s));
    setSession(s);
  }, []);

  // Cierra la sesión automáticamente cuando el token expira
  useEffect(() => {
    if (!session) return;
    const t = setTimeout(logout, Math.min(expira(session.token) - Date.now(), 2 ** 31 - 1));
    return () => clearTimeout(t);
  }, [session, logout]);

  // Al abrir la app, confirma la sesión con el backend (y refresca el rol por si cambió)
  useEffect(() => {
    if (!session) return;
    api('/auth/me', { token: session.token })
      .then((user) => setSession((s) => s && { ...s, user }))
      .catch((e) => e.status === 401 && logout());
  }, [session?.token]); // eslint-disable-line react-hooks/exhaustive-deps

  // Petición autenticada: si el backend responde 401 se cierra la sesión
  const request = useCallback((path, opts) => api(path, { ...opts, token: session?.token }).catch((e) => {
    if (e.status === 401) logout();
    throw e;
  }), [session, logout]);

  const user = session?.user;
  const value = { user, isAdmin: user?.rol === 'admin', login, logout, request };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Protege rutas: sin sesión -> /login (y vuelve después); sin rol -> /productos
export function RequireAuth({ role, children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (role && user.rol !== role) return <Navigate to="/productos" replace />;
  return children;
}
