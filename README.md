# Reto Full Stack – Entrega final: Gestor de Inventario

Aplicación full stack: API REST con **Node.js + Express + MongoDB (Mongoose)**, autenticación **JWT con roles** (admin / usuario), integración con una **API externa de tasas de cambio** y frontend en **React + React Router** (Vite), desplegada en **Render** con **MongoDB Atlas**.

## Enlaces de entrega
- Repositorio GitHub: https://github.com/reiL-0/reto-fullstack-inventario
- Despliegue en la nube: https://reto-fullstack-inventario.onrender.com
- Video demostrativo: `Video_Demo_Reto_Final.mp4` (incluido en el .zip de entrega)

## Funcionalidades
- Registro e inicio de sesión con JWT; sesión persistente en el navegador con cierre automático al expirar el token.
- **Roles**: `usuario` crea productos y edita/elimina solo los suyos; `admin` edita/elimina cualquiera y gestiona los roles de los usuarios (sección *Usuarios*).
- Catálogo público con **búsqueda, filtro por rango de precio, orden y paginación**.
- Detalle de producto (ruta dinámica `/productos/:id`) con el **precio convertido a cualquier moneda** usando una API externa.
- Interfaz responsiva: en móvil la tabla se convierte en tarjetas.

## Estructura

```
reto-fullstack/
├── package.json, vite.config.mjs, render.yaml, .env.example, postman_collection.json
├── backend/
│   ├── server.js                  # Express: helmet, JSON, rutas /api, sirve el build de React
│   ├── models/                    # User.js (con rol), Product.js
│   ├── controllers/
│   │   ├── authController.js      # registro, login, /me, gestión de usuarios (admin)
│   │   ├── productController.js   # CRUD + filtros + paginación + permisos de dueño/admin
│   │   └── currencyController.js  # API externa de tasas de cambio (con caché y timeout)
│   ├── routes/                    # auth.js, products.js, currency.js
│   ├── middleware/
│   │   ├── auth.js                # auth (verifica JWT) y permit(...roles)
│   │   ├── validate.js            # required, validEmailPassword, validProduct, validId
│   │   └── error.js               # 404 + manejador central de errores (JSON { error })
│   └── tests/                     # Jest + Supertest
│       ├── unit.test.js           # middlewares y API externa (fetch simulado)
│       ├── api.test.js            # pruebas funcionales de todos los endpoints
│       └── security.test.js       # inyección NoSQL, JWT manipulado, escalada de privilegios
└── frontend/                      # React (Vite). Build en frontend/dist
    ├── index.html
    └── src/
        ├── main.jsx               # Router: rutas públicas, dinámicas y protegidas
        ├── auth.jsx               # AuthContext (sesión), api(), RequireAuth
        ├── style.css
        └── pages/                 # Login, Products, ProductDetail, ProductForm, Users
```

## Flujo del sistema
1. El usuario abre la app (React). El catálogo `/productos` es público.
2. En `/login` o `/registro` el frontend llama a `POST /api/auth/login|register`; el backend valida, compara/guarda la contraseña con bcrypt y responde `{ token, user }`. El token incluye `id`, `nombre` y `rol`.
3. `AuthContext` guarda la sesión en `localStorage`, la confirma con `GET /api/auth/me` al abrir la app y programa el cierre automático al expirar el token.
4. Las rutas protegidas (`RequireAuth`) redirigen a `/login` si no hay sesión y vuelven a la página original al entrar. `/admin/usuarios` exige rol `admin`.
5. Cada petición protegida envía `Authorization: Bearer <token>`. En el backend: `ruta → auth (JWT) → permit/validate → controlador → Mongoose → MongoDB`. Si responde 401, el frontend cierra la sesión.
6. En el detalle, el frontend pide `GET /api/currency/convert`; el backend consulta la API externa (o su caché) y devuelve el precio convertido.

## Ejecutar en local
Requisitos: Node.js 20+, MongoDB local o cadena de MongoDB Atlas.

```bash
npm install
cp .env.example .env      # MONGO_URI, JWT_SECRET, ADMIN_EMAIL
npm run build             # compila React a frontend/dist
npm start                 # http://localhost:3000
```

Desarrollo con recarga: `npm run dev` (backend en :3000) y `npm run dev:front` (Vite en :5173, redirige `/api` al backend).
Depuración: `npm run debug` (abre el inspector de Node; en Chrome ir a `chrome://inspect` o usar el depurador de VS Code).

Variables de entorno: `PORT`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN` (2h por defecto), `ADMIN_EMAIL` (quien se registre con ese correo será admin), `FX_API_URL` (opcional).

## API
Base `/api`. Errores siempre como `{ "error": "mensaje" }`. Rutas protegidas: `Authorization: Bearer <token>`.

### Autenticación y usuarios
| Método | Ruta | Acceso | Cuerpo | Respuesta |
|---|---|---|---|---|
| POST | `/auth/register` | Público | `nombre, email, password (≥6)` | 201 `{ token, user }` · 400 · 409 |
| POST | `/auth/login` | Público | `email, password` | 200 `{ token, user }` · 401 |
| GET | `/auth/me` | Usuario | – | 200 usuario actual · 401 |
| GET | `/auth/users` | **Admin** | – | 200 lista de usuarios · 401 · 403 |
| PATCH | `/auth/users/:id/rol` | **Admin** | `rol: "usuario" \| "admin"` | 200 usuario · 400 · 403 · 404 |

Registro y login tienen límite de 20 intentos por IP cada 15 minutos (429).

### Productos
| Método | Ruta | Acceso | Cuerpo / Query | Respuesta |
|---|---|---|---|---|
| GET | `/products` | Público | `page, limit (≤50), q, minPrecio, maxPrecio, sort` | 200 `{ data, page, limit, total, pages }` |
| GET | `/products/:id` | Público | – | 200 producto · 400 · 404 |
| POST | `/products` | Usuario | `nombre, precio, [descripcion, stock]` | 201 · 400 · 401 |
| PUT | `/products/:id` | Creador o admin | campos a modificar | 200 · 400 · 401 · 403 · 404 |
| DELETE | `/products/:id` | Creador o admin | – | 200 `{ mensaje }` · 401 · 403 · 404 |

`sort` admite `nombre, precio, stock, createdAt` (con `-` delante para descendente). Ejemplo: `/api/products?q=cua&minPrecio=1&maxPrecio=20&sort=-precio&page=2&limit=5`.

### Conversión de moneda (API externa)
| Método | Ruta | Query | Respuesta |
|---|---|---|---|
| GET | `/currency/convert` | `amount, from (USD), to (COP)` | 200 `{ amount, from, to, rate, result, actualizado }` · 400 · 502 |
| GET | `/currency/codes` | – | 200 `["USD","COP","EUR",...]` |

La colección `postman_collection.json` incluye todas las peticiones (el login guarda el token automáticamente).

## Autenticación y autorización
- Contraseñas con hash **bcrypt**; nunca se devuelven en las respuestas.
- JWT firmado con `JWT_SECRET` (solo HS256), expira en 2 h. Payload: `{ id, nombre, rol }`.
- `auth` verifica el token; `permit('admin')` restringe por rol; el controlador de productos comprueba que el usuario sea el creador o admin.
- Nadie puede asignarse un rol al registrarse (el campo `rol` del cuerpo se ignora). El primer admin se define con `ADMIN_EMAIL` (al registrarse o, si la cuenta ya existía, al iniciar sesión); después un admin puede promover a otros. Un admin no puede cambiar su propio rol.
- En el frontend, `AuthContext` centraliza la sesión y `RequireAuth` protege rutas. La UI oculta botones según el rol, pero la seguridad real la aplica siempre el backend.

## Integración de la API externa
Se usa **ExchangeRate-API** (`https://open.er-api.com/v6/latest/{BASE}`): REST, gratuita y sin API key, incluye COP.
- El backend actúa de intermediario (el navegador nunca llama directamente a la API externa).
- Valida `amount` (número ≥ 0) y los códigos de moneda (3 letras) **antes** de llamar.
- `fetch` con **timeout de 5 s** (`AbortSignal.timeout`); si falla la red o la respuesta no es válida → 502 con mensaje claro; moneda desconocida → 400.
- **Caché en memoria de 1 hora** por moneda base: la API se actualiza una vez al día, así se evitan llamadas repetidas y la app responde más rápido.

## Seguridad
- `helmet` (CSP, `nosniff`, sin `X-Powered-By`), límite de 10 kb en el cuerpo JSON, rate limit en login/registro.
- Validación estricta de tipos en rutas protegidas: se rechazan objetos/arrays, lo que bloquea **inyección NoSQL** (`{ "$gt": "" }`). Los parámetros de búsqueda se convierten a texto y se escapan antes de usarse en una expresión regular.
- IDs validados antes de consultar; React escapa el contenido mostrado (evita XSS).

## Pruebas
`npm test` (Jest + Supertest + MongoDB en memoria, no requiere instalar Mongo): **43 pruebas**.
- **Unitarias** (`unit.test.js`): middlewares de validación, roles y errores; la integración con la API externa con `fetch` simulado (conversión, caché, validación, API caída).
- **Funcionales** (`api.test.js`): registro/login, CRUD, permisos creador/admin, filtros, paginación y sección admin.
- **Seguridad** (`security.test.js`): inyección NoSQL en body y query, regex maliciosa, token con otro secreto, `alg: none`, token expirado, intento de auto-asignarse admin, hash nunca expuesto, JSON mal formado, cuerpo demasiado grande y cabeceras de helmet.

## Despliegue (Render + MongoDB Atlas)
1. MongoDB Atlas: clúster gratuito, usuario de base de datos y acceso de red `0.0.0.0/0`. Copiar la cadena de conexión.
2. Subir el repositorio a GitHub.
3. Render → *New → Blueprint* (usa `render.yaml`) o *Web Service* con Build `npm ci --include=dev && npm run build` y Start `npm start`.
4. Variables: `MONGO_URI`, `JWT_SECRET` (Render la genera), `ADMIN_EMAIL`.
5. Un solo servicio sirve la API (`/api`) y el frontend React (cualquier otra ruta devuelve `index.html` para que React Router la resuelva).

## Uso de IA (según lo pedido en el reto)
- **Paginación (GET con Express + MongoDB)**: la IA propuso `skip/limit` con `page` y `limit` leídos con `parseInt`. Se adaptó: límites (`page ≥ 1`, `limit ≤ 50`), total con `countDocuments` en paralelo (`Promise.all`), filtros por nombre/precio, orden con lista blanca y conversión de los query params a texto para evitar inyección NoSQL. Se descartó la paginación por cursor por ser innecesaria para el tamaño del inventario.
- **Consumo de API externa en Node**: el ejemplo usaba `axios` sin timeout y devolvía la respuesta tal cual. Se reemplazó por `fetch` nativo (Node 20, sin dependencias nuevas), se añadió timeout, validación de parámetros y de la respuesta, errores 400/502 diferenciados y caché.
- **Rutas dinámicas en React Router**: se compararon `<BrowserRouter><Routes>` y `createBrowserRouter`. Se eligió `createBrowserRouter` (API recomendada en v6.4+/v7) con un layout común (`<Outlet/>`), ruta dinámica `/productos/:id` leída con `useParams`, rutas protegidas con un componente `RequireAuth` y ruta `*` para 404.
- Todo el código generado fue revisado, ajustado al proyecto y probado (`npm test` y pruebas manuales en el navegador).
