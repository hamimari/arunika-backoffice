import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import queryClient from './api/queryClient';
import { useAuthStore } from './store/authStore';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import FairyTalesPage from './pages/content/FairyTalesPage';
import ArCardsPage from './pages/content/ArCardsPage';
import TracingPage from './pages/content/TracingPage';
import CountingPage from './pages/content/CountingPage';
import BadgesPage from './pages/content/BadgesPage';
import CategoriesPage from './pages/content/CategoriesPage';
import BannersPage from './pages/content/BannersPage';
import UsersPage from './pages/users/UsersPage';
import UserDetailPage from './pages/users/UserDetailPage';
import PaymentsPage from './pages/payments/PaymentsPage';
import CampaignsPage from './pages/campaigns/CampaignsPage';
import PremiumPackagesPage from './pages/packages/PremiumPackagesPage';
import ArCardCategoriesPage from './pages/content/ArCardCategoriesPage';
import DongengCategoriesPage from './pages/content/DongengCategoriesPage';
import ProductsPage from './pages/products/ProductsPage';
import OrdersPage from './pages/orders/OrdersPage';
import StoreProductsPage from './pages/store-products/StoreProductsPage';
import FeatureFlagsPage from './pages/settings/FeatureFlagsPage';
import StrikePricePage from './pages/settings/StrikePricePage';
import RolesPage from './pages/settings/RolesPage';
import AngkaPage from './pages/angka/AngkaPage';
import AngkaLevelEditorPage from './pages/angka/AngkaLevelEditorPage';
import BankKataPage from './pages/bh/BankKataPage';
import MutuPage from './pages/bh/MutuPage';
import SaranMingguanPage from './pages/report/SaranMingguanPage';
import KesehatanLaporanPage from './pages/report/KesehatanLaporanPage';
import HurufListPage from './pages/huruf/HurufListPage';
import HurufEditorPage from './pages/huruf/HurufEditorPage';
import MomenKontenPage from './pages/momen/MomenKontenPage';
import MomenPemakaianPage from './pages/momen/MomenPemakaianPage';
import RequireFeatureRole from './components/RequireFeatureRole';
import PpKomponenPage from './pages/pp/KomponenPage';
import PpKontenPage from './pages/pp/KontenPage';
import PpBerbagiPage from './pages/pp/BerbagiPage';

function AppInit() {
  const initFromStorage = useAuthStore((s) => s.initFromStorage);
  useEffect(() => {
    initFromStorage();
  }, [initFromStorage]);
  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppInit />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="content/fairy-tales" element={<FairyTalesPage />} />
            <Route path="content/ar-cards" element={<ArCardsPage />} />
            <Route path="content/tracing" element={<TracingPage />} />
            <Route path="content/counting" element={<CountingPage />} />
            <Route path="content/badges" element={<BadgesPage />} />
            <Route path="content/categories" element={<CategoriesPage />} />
            <Route path="content/ar-card-categories" element={<ArCardCategoriesPage />} />
            <Route path="content/dongeng-categories" element={<DongengCategoriesPage />} />
            <Route path="content/banners" element={<BannersPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="users/:id" element={<UserDetailPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="campaigns" element={<CampaignsPage />} />
            <Route path="packages" element={<PremiumPackagesPage />} />
            <Route path="products" element={<ProductsPage />} />
            <Route path="orders" element={<OrdersPage />} />
            <Route path="store-products" element={<StoreProductsPage />} />
            <Route path="feature-flags" element={<FeatureFlagsPage />} />
            <Route path="strike-prices" element={<StrikePricePage />} />
            <Route path="angka" element={<AngkaPage />} />
            <Route path="angka/levels/:id" element={<AngkaLevelEditorPage />} />
            <Route path="bh/words" element={<BankKataPage />} />
            <Route path="bh/quality" element={<MutuPage />} />
            <Route path="report/tips" element={<SaranMingguanPage />} />
            <Route path="report/health" element={<KesehatanLaporanPage />} />
            <Route path="huruf" element={<HurufListPage />} />
            <Route path="huruf/:id" element={<HurufEditorPage />} />
            <Route path="momen/content" element={<MomenKontenPage />} />
            <Route path="momen/usage" element={<MomenPemakaianPage />} />
            <Route
              path="pp/komponen"
              element={<RequireFeatureRole roles={['pp_content']}><PpKomponenPage /></RequireFeatureRole>}
            />
            <Route
              path="pp/konten"
              element={<RequireFeatureRole roles={['pp_content']}><PpKontenPage /></RequireFeatureRole>}
            />
            <Route
              path="pp/berbagi"
              element={
                <RequireFeatureRole roles={['pp_content', 'pp_moderator']}><PpBerbagiPage /></RequireFeatureRole>
              }
            />
            <Route path="settings/roles" element={<RolesPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
