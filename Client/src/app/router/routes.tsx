import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { PublicLayout } from '@/components/layouts/PublicLayout'
import { AccessPage } from '@/pages/AccessPage'
import { ProtectedRoute } from './ProtectedRoute'
import { RoleRoute } from './RoleRoute'
import { RouteLoading } from './RouteLoading'
import { RouteErrorPage } from './RouteErrorPage'

const Catalog = lazy(() => import('@/pages/catalog/CatalogPage').then(module => ({ default: module.CatalogPage })))
const Cart = lazy(() => import('@/pages/catalog/CartPage').then(module => ({ default: module.CartPage })))
const loadAuthPages = () => import('@/pages/auth/AuthPages')
const Login = lazy(() => loadAuthPages().then(module => ({ default: module.LoginPage })))
const Register = lazy(() => loadAuthPages().then(module => ({ default: module.RegisterPage })))
const Checkout = lazy(() => import('@/pages/orders/CheckoutPage').then(module => ({ default: module.CheckoutPage })))
const Orders = lazy(() => import('@/pages/orders/OrdersPage').then(module => ({ default: module.OrdersPage })))
const OrderDetail = lazy(() => import('@/pages/orders/OrderDetailPage').then(module => ({ default: module.OrderDetailPage })))
const OperatorLayout = lazy(() => import('@/components/layouts/AppLayout').then(module => ({ default: module.AppLayout })))
const Sagas = lazy(() => import('@/pages/ops/SagasPage'))
const SagaDetail = lazy(() => import('@/pages/ops/SagaDetailPage'))
const Events = lazy(() => import('@/pages/ops/EventsPage'))
const Services = lazy(() => import('@/pages/ops/ServicesPage'))
const OperatorCatalog = lazy(() => import('@/pages/ops/CatalogPage'))
const Inventory = lazy(() => import('@/pages/ops/InventoryPage'))

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    ErrorBoundary: RouteErrorPage,
    children: [
      { index: true, element: <Navigate to="/catalog" replace /> },
      { path: 'catalog', element: <Catalog /> },
      { path: 'cart', element: <Cart /> },
      { path: 'login', element: <Login /> },
      { path: 'register', element: <Register /> },
      { path: '403', element: <AccessPage forbidden /> },
      { path: '*', element: <AccessPage /> },
      { element: <ProtectedRoute />, children: [
        { element: <RoleRoute role="Customer" />, children: [
          { path: 'checkout', element: <Checkout /> },
          { path: 'orders', element: <Orders /> },
          { path: 'orders/:id', element: <OrderDetail /> },
        ] },
      ] },
    ],
  },
  { element: <ProtectedRoute />, ErrorBoundary: RouteErrorPage, children: [
    { element: <RoleRoute role="Operator" />, children: [
      { path: 'ops', element: <Suspense fallback={<main className="public-main"><RouteLoading /></main>}><OperatorLayout /></Suspense>, children: [
        { index: true, element: <Navigate to="/ops/sagas" replace /> },
        { path: 'sagas', element: <Sagas /> },
        { path: 'sagas/:id', element: <SagaDetail /> },
        { path: 'events', element: <Events /> },
        { path: 'services', element: <Services /> },
        { path: 'catalog', element: <OperatorCatalog /> },
        { path: 'inventory', element: <Inventory /> },
        { path: '*', element: <AccessPage /> },
      ] },
    ] },
  ] },
])
