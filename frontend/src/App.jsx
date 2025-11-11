import React from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Home from './pages/Home';
import Event from './pages/Event';
import Venues from './pages/Venues';
import Bookings from './pages/Bookings';
import AdminReport from './pages/AdminReport';
import Login from './pages/Login';

// Protected Route Component (No Change)
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="container">
        <div className="loading-spinner-container">
          <div className="spinner-large"></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }
  
  return isAuthenticated ? children : <Navigate to="/login" replace />;
};

// Navigation Component (UPDATED: Added Website Name)
const Navigation = () => {
  const { user, logout, isAuthenticated } = useAuth();
  
  return (
    <div className="nav">
      <div className="nav-left">
        {/* ADDED Website Title/Link */}
        <Link to="/" className="nav-title" style={{ fontWeight: 'bold', fontSize: '1.2rem', marginRight: '20px' }}>
          BookMyConcert
        </Link>
        {/* EXISTING Links */}
        <Link to="/">Home</Link>
        <Link to="/venues">Venues</Link>
        {isAuthenticated && <Link to="/bookings">My Bookings</Link>}
        <Link to="/admin/report">Admin Report</Link>
      </div>
      <div className="nav-right">
        {isAuthenticated ? (
          <>
            <span className="nav-user">Welcome, {user?.name}</span>
            <button onClick={logout} className="button-nav">Logout</button>
          </>
        ) : (
          <Link to="/login" className="button-nav">Login</Link>
        )}
      </div>
    </div>
  );
};

// NEW: Global Footer Component
const Footer = () => (
    <footer style={{ 
        textAlign: 'center', 
        padding: '20px 0', 
        borderTop: '1px solid #eee', 
        marginTop: '50px', 
        fontSize: '0.85rem',
        color: 'var(--subtle-text-color)' 
    }}>
        <p>&copy; {new Date().getFullYear()} BookMyConcert. All rights reserved. | Simple Concert Management System Demo</p>
    </footer>
);


const AppRoutes = () => {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <Navigation />
        <div className="container" style={{ flexGrow: 1 }}>
            <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/" element={<Home />} />
                <Route path="/events/:id" element={<Event />} />
                <Route path="/venues" element={<Venues />} />
                <Route path="/venues/:id/events" element={<Home />} />
                <Route 
                    path="/bookings" 
                    element={
                        <ProtectedRoute>
                            <Bookings />
                        </ProtectedRoute>
                    } 
                />
                <Route path="/admin/report" element={<AdminReport />} />
            </Routes>
        </div>
        <Footer />
    </div>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}