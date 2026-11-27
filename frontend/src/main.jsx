import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, NavLink, Outlet, RouterProvider, Link } from 'react-router-dom';
import { AuthProvider, RequireAuth, useAuth } from './auth';
import Login from './pages/Login';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import ProductForm from './pages/ProductForm';
import Users from './pages/Users';
import './style.css';

function Layout() {
  const { user, isAdmin, logout } = useAuth();
  return (
    <>
      <header className="topbar">
        <Link to="/productos" className="brand">📦 Inventario</Link>
        <nav>
          <NavLink to="/productos" end>Productos</NavLink>
          {user && <NavLink to="/productos/nuevo">Nuevo</NavLink>}
          {isAdmin && <NavLink to="/admin/usuarios">Usuarios</NavLink>}
          {user
            ? <span className="who">{user.nombre}{isAdmin && <span className="badge">admin</span>}<button className="ghost" onClick={logout}>Salir</button></span>
            : <NavLink to="/login">Iniciar sesión</NavLink>}
        </nav>
      </header>
      <main><Outlet /></main>
    </>
  );
}

const NotFound = () => <section className="card"><h2>Página no encontrada</h2><Link to="/productos">Volver al inventario</Link></section>;

// Rutas: estáticas, dinámicas (:id) y protegidas por sesión/rol
const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  { path: '/registro', element: <Login registro /> },
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Navigate to="/productos" replace /> },
      { path: '/productos', element: <Products /> },
      { path: '/productos/nuevo', element: <RequireAuth><ProductForm /></RequireAuth> },
      { path: '/productos/:id', element: <ProductDetail /> },
      { path: '/productos/:id/editar', element: <RequireAuth><ProductForm /></RequireAuth> },
      { path: '/admin/usuarios', element: <RequireAuth role="admin"><Users /></RequireAuth> },
      { path: '*', element: <NotFound /> }
    ]
  }
]);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider><RouterProvider router={router} /></AuthProvider>
  </StrictMode>
);
