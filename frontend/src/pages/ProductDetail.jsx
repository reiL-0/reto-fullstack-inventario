import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, useAuth } from '../auth';
import { canEdit, money } from './Products';

// Ruta dinámica /productos/:id + conversión del precio con la API externa de tasas de cambio
export default function ProductDetail() {
  const { id } = useParams();
  const { user, request } = useAuth();
  const navigate = useNavigate();
  const [p, setP] = useState(null);
  const [error, setError] = useState('');
  const [codes, setCodes] = useState(['COP', 'EUR', 'MXN']);
  const [to, setTo] = useState(localStorage.getItem('moneda') || 'COP');
  const [conv, setConv] = useState(null);
  const [convError, setConvError] = useState('');

  useEffect(() => { api(`/products/${id}`).then(setP).catch((e) => setError(e.message)); }, [id]);
  useEffect(() => { api('/currency/codes').then(setCodes).catch(() => {}); }, []);
  useEffect(() => {
    if (!p) return;
    localStorage.setItem('moneda', to);
    setConv(null); setConvError('');
    api(`/currency/convert?amount=${p.precio}&from=USD&to=${to}`).then(setConv).catch((e) => setConvError(e.message));
  }, [p, to]);

  const eliminar = async () => {
    if (!confirm(`¿Eliminar "${p.nombre}"?`)) return;
    try { await request(`/products/${id}`, { method: 'DELETE' }); navigate('/productos'); } catch (e) { setError(e.message); }
  };

  if (error) return <section className="card"><p className="error">{error}</p><Link to="/productos">← Volver</Link></section>;
  if (!p) return <section className="card"><p className="muted">Cargando…</p></section>;

  return (
    <section className="card">
      <Link to="/productos" className="muted">← Volver al listado</Link>
      <h2>{p.nombre}</h2>
      <p>{p.descripcion || <span className="muted">Sin descripción</span>}</p>
      <dl className="specs">
        <dt>Precio</dt><dd>{money(p.precio)}</dd>
        <dt>Stock</dt><dd>{p.stock} unidades</dd>
        <dt>Creado por</dt><dd>{p.creadoPor?.nombre || '—'}</dd>
        <dt>Actualizado</dt><dd>{new Date(p.updatedAt).toLocaleString('es-CO')}</dd>
      </dl>

      <div className="converter">
        <label htmlFor="moneda">Precio en otra moneda</label>
        <div className="row">
          <select id="moneda" value={to} onChange={(e) => setTo(e.target.value)}>
            {codes.map((c) => <option key={c}>{c}</option>)}
          </select>
          <strong className="big">{conv ? money(conv.result, conv.to) : convError ? '—' : '…'}</strong>
        </div>
        {conv && <p className="muted">1 USD = {conv.rate} {conv.to} · tasas de open.er-api.com, actualizado {new Date(conv.actualizado).toLocaleDateString('es-CO')}</p>}
        {convError && <p className="error">{convError}</p>}
      </div>

      {canEdit(user, p) && (
        <div className="row">
          <Link className="btn" to={`/productos/${id}/editar`}>Editar</Link>
          <button className="danger" onClick={eliminar}>Eliminar</button>
        </div>
      )}
    </section>
  );
}
