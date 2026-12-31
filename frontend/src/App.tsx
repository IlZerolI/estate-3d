import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { I18nProvider } from "./lib/i18n";
import { AuthProvider } from "./lib/auth";
import { Layout } from "./components/Layout";
import { AdminOnlyRoute, ProtectedRoute } from "./components/ProtectedRoute";
import Home from "./pages/Home";
import Search from "./pages/Search";
import PropertyDetail from "./pages/PropertyDetail";
import Viewer from "./pages/Viewer";
import Favorites from "./pages/Favorites";
import Compare from "./pages/Compare";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Profile from "./pages/Profile";
import Dashboard from "./pages/Dashboard";
import Admin from "./pages/Admin";
import NotFound from "./pages/NotFound";
import DevelopmentsPage from "./pages/DevelopmentsPage";
import DevelopmentPage from "./pages/DevelopmentPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { refetchOnWindowFocus: false, retry: 1, staleTime: 30_000 },
  },
});

function EmbedRedirect() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  useEffect(() => {
    if (!slug) return;
    const next = new URLSearchParams(params);
    next.set("embed", "1");
    navigate(`/razvoj/${slug}?${next.toString()}`, { replace: true });
  }, [navigate, params, slug]);
  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <AuthProvider>
          <BrowserRouter>
            <Layout>
              <Routes>
                <Route path="/razvoj/:slug/embed" element={<EmbedRedirect />} />
                <Route path="/" element={<Home />} />
                <Route path="/katalog" element={<Search />} />
                <Route path="/razvoji" element={<DevelopmentsPage />} />
                <Route path="/razvoj/:slug" element={<DevelopmentPage />} />
                <Route path="/nekretnine/:slug" element={<PropertyDetail />} />
                <Route path="/nekretnine/:slug/3d" element={<Viewer />} />
                <Route path="/omiljeni" element={<ProtectedRoute><Favorites /></ProtectedRoute>} />
                <Route path="/poredjenje" element={<Compare />} />
                <Route path="/prijava" element={<Login />} />
                <Route path="/registracija" element={<Register />} />
                <Route path="/profil" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
                <Route path="/kontrolna-tabla" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                <Route path="/administracija" element={<Navigate to="/uprava" replace />} />
                <Route path="/uprava" element={<AdminOnlyRoute><Admin /></AdminOnlyRoute>} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Layout>
          </BrowserRouter>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}