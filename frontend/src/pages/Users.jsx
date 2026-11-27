import { useEffect, useState } from 'react';
import { useAuth } from '../auth';

// Sección solo para admin: lista de usuarios y cambio de rol
export default function Users() {
  const { user, request } = useAuth();
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => { request('/auth/users').then(setUsers).catch((e) => setError(e.message)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cambiarRol = async (u, rol) => {
    setError('');
    try {
      const actualizado = await request(`/auth/users/${u.id}/rol`, { method: 'PATCH', body: { rol } });
      setUsers(users.map((x) => (x.id === u.id ? actualizado : x)));
    } catch (e) { setError(e.message); }
  };

  return (
    <section className="card">
      <h2>Usuarios</h2>
      <p className="error" role="alert">{error}</p>
      <table className="responsive">
        <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td data-label="Nombre">{u.nombre}</td>
              <td data-label="Correo">{u.email}</td>
              <td data-label="Rol">
                <select value={u.rol} disabled={u.id === user.id} onChange={(e) => cambiarRol(u, e.target.value)} aria-label={`Rol de ${u.nombre}`}>
                  <option value="usuario">usuario</option>
                  <option value="admin">admin</option>
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
