import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, useAuth } from '../auth';

// /productos/nuevo y /productos/:id/editar
export default function ProductForm() {
  const { id } = useParams();
  const { request } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ nombre: '', descripcion: '', precio: '', stock: '0' });
  const [error, setError] = useState('');

  useEffect(() => {
    if (id) api(`/products/${id}`).then((p) => setForm({ nombre: p.nombre, descripcion: p.descripcion, precio: String(p.precio), stock: String(p.stock) })).catch((e) => setError(e.message));
  }, [id]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const guardar = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const body = { ...form, precio: Number(form.precio), stock: Number(form.stock || 0) };
      const p = await request(id ? `/products/${id}` : '/products', { method: id ? 'PUT' : 'POST', body });
      navigate(`/productos/${p._id}`);
    } catch (err) { setError(err.message); }
  };

  return (
    <section className="card">
      <h2>{id ? 'Editar producto' : 'Nuevo producto'}</h2>
      <form className="grid-form" onSubmit={guardar}>
        <div><label htmlFor="nombre">Nombre</label><input id="nombre" required maxLength={100} value={form.nombre} onChange={set('nombre')} /></div>
        <div><label htmlFor="precio">Precio (USD)</label><input id="precio" type="number" min="0" step="0.01" required value={form.precio} onChange={set('precio')} /></div>
        <div><label htmlFor="stock">Stock</label><input id="stock" type="number" min="0" step="1" value={form.stock} onChange={set('stock')} /></div>
        <div className="wide"><label htmlFor="descripcion">Descripción</label><textarea id="descripcion" maxLength={500} rows={3} value={form.descripcion} onChange={set('descripcion')} /></div>
        <p className="error wide" role="alert">{error}</p>
        <div className="row wide">
          <button>{id ? 'Guardar cambios' : 'Crear producto'}</button>
          <Link className="btn ghost" to={id ? `/productos/${id}` : '/productos'}>Cancelar</Link>
        </div>
      </form>
    </section>
  );
}
