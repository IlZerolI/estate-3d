import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return <div className="container-x py-24 text-center text-stone">Učitavanje...</div>;
  }
  if (!user) return <Navigate to="/prijava" state={{ from: location.pathname }} replace />;
  return <>{children}</>;
}

export function AdminOnlyRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="container-x py-24 text-center text-stone">Učitavanje...</div>;
  if (!user) return <Navigate to="/prijava" state={{ from: location.pathname }} replace />;
  if (user.role !== "admin") return <Navigate to="/kontrolna-tabla" replace />;
  return <>{children}</>;
}