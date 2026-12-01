import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from './app/hooks';
import { bootstrapAuth, selectAuthLoading, selectUser } from './features/auth/authSlice';
import { isAdmin } from './common/utils/access';
import CartSync from './common/components/CartSync.jsx';
import StoreLayout from './layouts/StoreLayout.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
const Shop = lazy(() => import('./pages/Shop.jsx'));
const ProductDetail = lazy(() => import('./pages/ProductDetail.jsx'));
const Cart = lazy(() => import('./pages/Cart.jsx'));
const Orders = lazy(() => import('./pages/Orders.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword.jsx'));
const ResetPassword = lazy(() => import('./pages/ResetPassword.jsx'));
const SetPassword = lazy(() => import('./pages/SetPassword.jsx'));
const Checkout = lazy(() => import('./pages/Checkout.jsx'));
const OrderConfirmation = lazy(() => import('./pages/OrderConfirmation.jsx'));
const OrderDetail = lazy(() => import('./pages/OrderDetail.jsx'));
const AdminCarts = lazy(() => import('./admin/Carts.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));
const Dashboard = lazy(() => import('./admin/Dashboard.jsx'));
const AdminUsers = lazy(() => import('./admin/Users.jsx'));
const AdminUserDetail = lazy(() => import('./admin/UserDetail.jsx'));
const AdminClients = lazy(() => import('./admin/Clients.jsx'));
const AdminClientDetail = lazy(() => import('./admin/ClientDetail.jsx'));
const AdminCategories = lazy(() => import('./admin/Categories.jsx'));
const AdminProducts = lazy(() => import('./admin/Products.jsx'));
const AdminProductForm = lazy(() => import('./admin/ProductForm.jsx'));
const AdminOrders = lazy(() => import('./admin/Orders.jsx'));
const AdminOrderDetail = lazy(() => import('./admin/OrderDetail.jsx'));
const AdminNotifications = lazy(() => import('./admin/Notifications.jsx'));
const AdminAudit = lazy(() => import('./admin/Audit.jsx'));
const AdminProfile = lazy(() => import('./admin/Profile.jsx'));

function LegacyRedirect({ to }) {
  const { id } = useParams();
  return <Navigate to={to(id)} replace />;
}

function PasswordGate({ children }) {
  const user = useAppSelector(selectUser);
  const location = useLocation();
  if (user?.mustChangePassword && location.pathname !== '/set-password') return <Navigate to="/set-password" replace />;
  return children;
}

function RequireAuth({ admin, children }) {
  const user = useAppSelector(selectUser);
  const loading = useAppSelector(selectAuthLoading);
  const location = useLocation();
  if (loading) return <div className="p-[60px] text-center text-muted">Loading...</div>;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  if (admin && !isAdmin(user)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(bootstrapAuth());
  }, [dispatch]);

  return (
    <>
    <CartSync />
    <Suspense fallback={<div className="p-[60px] text-center text-muted">Loading...</div>}>
    <PasswordGate>
    <Routes>
      <Route element={<StoreLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/set-password" element={<SetPassword />} />
        <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
        <Route path="/order-confirmation/:id" element={<RequireAuth><OrderConfirmation /></RequireAuth>} />
        <Route path="/" element={<Shop />} />
        <Route path="/products/:id" element={<ProductDetail />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/orders" element={<RequireAuth><Orders /></RequireAuth>} />
        <Route path="/orders/:id" element={<RequireAuth><OrderDetail /></RequireAuth>} />
        <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route path="/admin" element={<RequireAuth admin><AdminLayout /></RequireAuth>}>
        <Route index element={<Dashboard />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="users/:id" element={<AdminUserDetail />} />
        <Route path="clients" element={<AdminClients />} />
        <Route path="clients/:id" element={<AdminClientDetail />} />
        <Route path="categories" element={<AdminCategories />} />
        <Route path="categories/:id" element={<AdminCategories />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="products/new" element={<AdminProductForm />} />
        <Route path="products/:id/edit" element={<AdminProductForm />} />
        <Route path="products/:id" element={<LegacyRedirect to={(id) => `/admin/products/${id}/edit`} />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="orders/:id" element={<AdminOrderDetail />} />
        <Route path="notifications" element={<AdminNotifications />} />
        <Route path="audit" element={<AdminAudit />} />
        <Route path="profile" element={<AdminProfile />} />
        <Route path="carts" element={<AdminCarts />} />
        <Route path="*" element={<NotFound admin />} />
      </Route>
    </Routes>
    </PasswordGate>
    </Suspense>
    </>
  );
}
