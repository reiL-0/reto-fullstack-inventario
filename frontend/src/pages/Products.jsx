import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';

export const money = (n, cur = 'USD') => new Intl.NumberFormat('es-CO', { style: 'currency', currency: cur }).format(n);
export const canEdit = (user, p) => user && (user.rol === 'admin' || (p.creadoPor?._id ?? p.creadoPor) === user.id);

// Listado con filtros y paginación. El estado vive en la URL (?q=&page=...) para poder compartir/recargar.
export default function Products() {
  const { user, request } = useAuth();
  const [params, setParams] = useSearchParams();
  const [res, setRes] = useState(null);
  const [error, setError] = useState('');
  const [recarga, setRecarga] = useState(0);
  const page = Number(params.get('page')) || 1;

  useEffect(() => {
    setError('');
    request(`/products?${params}`).then(setRes).catch((e) => setError(e.message));
  }, [params, recarga]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtrar = (e) => {
    e.preventDefault();
    const f = Object.fromEntries([...new FormData(e.target)].filter(([, v]) => v !== ''));
    setParams(f); // nuevo filtro -> vuelve a la página 1
  };
  const irA = (p) => { params.set('page', p); setParams(params); };

  const eliminar = async (p) => {
    if (!confirm(`¿Eliminar "${p.nombre}"?`)) return;
    try { await request(`/products/${p._id}`, { method: 'DELETE' }); setRecarga((n) => n + 1); } catch (e) { setError(e.message); }
  };

  return (
    <section className="card">
      <div className="row between">
        <h2>Productos</h2>
        {user && <Link className="btn" to="/productos/nuevo">+ Nuevo producto</Link>}
      </div>

      <form className="filters" onSubmit={filtrar} key={params.toString()}>
        <input name="q" placeholder="Buscar por nombre" defaultValue={params.get('q') || ''} aria-label="Buscar por nombre" />
        <input name="minPrecio" type="number" min="0" step="any" placeholder="Precio mín." defaultValue={params.get('minPrecio') || ''} aria-label="Precio mínimo" />
        <input name="maxPrecio" type="number" min="0" step="any" placeholder="Precio máx." defaultValue={params.get('maxPrecio') || ''} aria-label="Precio máximo" />
        <select name="sort" defaultValue={params.get('sort') || ''} aria-label="Ordenar">
          <option value="">Más recientes</option>
          <option value="nombre">Nombre A-Z</option>
          <option value="precio">Precio ↑</option>
          <option value="-precio">Precio ↓</option>
          <option value="-stock">Mayor stock</option>
        </select>
        <select name="limit" defaultValue={params.get('limit') || '10'} aria-label="Por página">
          {[5, 10, 20, 50].map((n) => <option key={n} value={n}>{n} / pág.</option>)}
        </select>
        <button>Filtrar</button>
        <button type="button" className="ghost" onClick={() => setParams({})}>Limpiar</button>
      </form>

      <p className="error" role="alert">{error}</p>
      {!res ? <p className="muted">Cargando…</p> : res.data.length === 0 ? <p className="muted">No hay productos que coincidan.</p> : (
        <table className="responsive">
          <thead><tr><th>Nombre</th><th>Precio</th><th>Stock</th><th>Creado por</th><th></th></tr></thead>
          <tbody>
            {res.data.map((p) => (
              <tr key={p._id}>
                <td data-label="Nombre"><Link to={`/productos/${p._id}`}>{p.nombre}</Link></td>
                <td data-label="Precio">{money(p.precio)}</td>
                <td data-label="Stock">{p.stock}</td>
                <td data-label="Creado por">{p.creadoPor?.nombre || '—'}</td>
                <td className="actions">
                  {canEdit(user, p) && <>
                    <Link className="btn ghost" to={`/productos/${p._id}/editar`}>Editar</Link>
                    <button className="danger" onClick={() => eliminar(p)}>Eliminar</button>
                  </>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {res && res.pages > 1 && (
        <nav className="pager" aria-label="Paginación">
          <button className="ghost" disabled={page <= 1} onClick={() => irA(page - 1)}>← Anterior</button>
          <span>Página {res.page} de {res.pages} · {res.total} productos</span>
          <button className="ghost" disabled={page >= res.pages} onClick={() => irA(page + 1)}>Siguiente →</button>
        </nav>
      )}
    </section>
  );
}
