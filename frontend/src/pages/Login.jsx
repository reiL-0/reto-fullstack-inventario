import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api, useAuth } from '../auth';

// /login y /registro comparten formulario
export default function Login({ registro = false }) {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const destino = state?.from?.pathname || '/productos';
  const [form, setForm] = useState({ nombre: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  if (user) return <Navigate to={destino} replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const enviar = async (e) => {
    e.preventDefault();
    setError(''); setCargando(true);
    try {
      const { nombre, ...cred } = form;
      login(await api(`/auth/${registro ? 'register' : 'login'}`, { method: 'POST', body: registro ? form : cred }));
      navigate(destino, { replace: true });
    } catch (err) { setError(err.message); } finally { setCargando(false); }
  };

  return (
    <div className="center">
      <form className="card login" onSubmit={enviar}>
        <h1>{registro ? 'Crear cuenta' : 'Iniciar sesión'}</h1>
        <p className="muted">Gestor de inventario</p>
        {registro && <><label htmlFor="nombre">Nombre</label><input id="nombre" required maxLength={60} autoComplete="name" value={form.nombre} onChange={set('nombre')} /></>}
        <label htmlFor="email">Correo</label>
        <input id="email" type="email" required autoComplete="email" value={form.email} onChange={set('email')} />
        <label htmlFor="password">Contraseña</label>
        <input id="password" type="password" required minLength={6} autoComplete={registro ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} />
        <p className="error" role="alert">{error}</p>
        <button className="full" disabled={cargando}>{cargando ? 'Enviando…' : registro ? 'Registrarme' : 'Entrar'}</button>
        <p className="switch">
          {registro ? <>¿Ya tienes cuenta? <Link to="/login" state={state}>Inicia sesión</Link></> : <>¿No tienes cuenta? <Link to="/registro" state={state}>Regístrate</Link></>}
        </p>
        <p className="switch"><Link to="/productos">Ver catálogo sin iniciar sesión</Link></p>
      </form>
    </div>
  );
}
