import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const API_URL = 'http://localhost:4000';
const ADMIN_PASSWORD = 'ADMINHERE'; // The custom password for access

// Simple formatting helper
const formatCurrency = (amount) => {
  return `$${parseFloat(amount || 0).toFixed(2)}`;
};

// Card component for dashboard tiles
const StatCard = ({ title, value, unit = '', color = 'var(--text-color)' }) => (
    <div className="card stat-card" style={{ padding: '20px', textAlign: 'center', minWidth: '200px', borderLeft: `5px solid ${color}` }}>
        <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--subtle-text-color)' }}>{title}</p>
        <h2 style={{ margin: '8px 0 0 0', fontSize: '2.2rem', fontWeight: 700, color: color }}>
            {value}
            {unit && <span style={{ fontSize: '1rem', marginLeft: '5px' }}>{unit}</span>}
        </h2>
    </div>
);

// Lock Screen Component
const AdminLockScreen = ({ onUnlock, error }) => {
    const [password, setPassword] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        if (password === ADMIN_PASSWORD) {
            onUnlock();
        } else {
            alert("Incorrect Admin Password.");
        }
    };

    return (
        <div className="card" style={{ maxWidth: '400px', margin: '100px auto', padding: '40px', textAlign: 'center', boxShadow: '0 4px 15px rgba(0,0,0,0.1)' }}>
            <h2 style={{ marginBottom: '20px', color: 'var(--primary-color)' }}>Admin Access Required</h2>
            <form onSubmit={handleSubmit}>
                <div className="form-group" style={{ marginBottom: '20px' }}>
                    <label htmlFor="admin-password" style={{ display: 'block', textAlign: 'left', marginBottom: '8px' }}>Admin Password</label>
                    <input
                        id="admin-password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className="input"
                        style={{ width: '100%', padding: '10px', boxSizing: 'border-box' }}
                        required
                    />
                </div>
                {error && <div className="feedback-error" style={{ marginBottom: '15px' }}>{error}</div>}
                <button type="submit" className="button button-primary" style={{ width: '100%' }}>
                    Unlock Dashboard
                </button>
            </form>
        </div>
    );
};


const AdminReport = () => {
    const { isAuthenticated, loading: authLoading } = useAuth();
    const navigate = useNavigate();
    
    // --- New States for Gated Access and Analytics ---
    const [isLocked, setIsLocked] = useState(true);
    const [reportData, setReportData] = useState([]); // For event-level revenue
    const [analyticsData, setAnalyticsData] = useState(null); // For overall stats
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const handleUnlock = () => {
        setIsLocked(false);
    };

    const fetchData = useCallback(async () => {
        if (isLocked) return;
        
        setLoading(true);
        setError(null);
        
        try {
            // 1. Fetch Event Revenue Report (Stored Procedure)
            const revenueRes = await fetch(`${API_URL}/api/reports/revenue`);
            if (!revenueRes.ok) throw new Error('Failed to fetch Event Revenue Report.');
            const revenueData = await revenueRes.json();
            setReportData(revenueData[0] || revenueData); 

            // 2. Fetch Overall Analytics (New Endpoint)
            const analyticsRes = await fetch(`${API_URL}/api/reports/analytics`);
            if (!analyticsRes.ok) throw new Error('Failed to fetch Overall Analytics.');
            const analyticsData = await analyticsRes.json();
            setAnalyticsData(analyticsData); 

        } catch (err) {
            setError(err.message);
            setReportData([]);
            setAnalyticsData(null);
        } finally {
            setLoading(false);
        }
    }, [isLocked]);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            navigate('/login', { replace: true });
            return;
        }
        if (!authLoading && isAuthenticated) {
            // If authenticated, we rely on the AdminLockScreen before fetching data
            if (!isLocked) {
                fetchData();
            } else {
                setLoading(false); // Stop general loading to show lock screen
            }
        }
    }, [isAuthenticated, authLoading, isLocked, fetchData, navigate]);
    
    
    // --- RENDER LOGIC: Auth, Lock, Loading, Error, Content ---

    // 1. Authentication/Initial Load
    if (authLoading) {
      return (
        <div className="loading-spinner-container"><div className="spinner-large"></div><p>Checking authentication...</p></div>
      );
    }

    // 2. Lock Screen (Only shown if authenticated)
    if (isLocked) {
        return <AdminLockScreen onUnlock={handleUnlock} error={error} />;
    }

    // 3. Loading (After Unlock)
    if (loading) {
        return (
            <div className="loading-spinner-container"><div className="spinner-large"></div><p>Loading Admin Dashboard data...</p></div>
        );
    }
    
    // 4. Error
    if (error) {
        return (<div className="feedback-error"><h3 style={{ margin: 0 }}>Dashboard Error</h3><p>{error}</p></div>);
    }
    
    return (
        <div className="admin-report-page">
            <div style={{ marginBottom: '32px' }}>
                <h1 style={{ marginBottom: '12px', fontSize: '2.5rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
                    Admin Dashboard
                </h1>
                <p style={{ color: 'var(--subtle-text-color)', fontSize: '16px' }}>
                    System-wide analytics, revenue reports, and recent activity.
                </p>
            </div>
            
            {/* --- ANALYTICS DASHBOARD TILES --- */}
            {analyticsData && (
                <>
                    <h2 style={{ marginBottom: '20px', fontSize: '1.5rem', fontWeight: 700 }}>System Analytics</h2>
                    <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', marginBottom: '40px' }}>
                        <StatCard 
                            title="Total System Revenue (Paid)" 
                            value={formatCurrency(analyticsData.totalRevenue)} 
                            color="var(--success-color)" 
                        />
                        <StatCard 
                            title="Total Bookings" 
                            value={analyticsData.totalBookings} 
                            unit="Bookings" 
                            color="var(--primary-color)" 
                        />
                        <StatCard 
                            title="Total Events" 
                            value={analyticsData.totalEvents} 
                            unit="Events" 
                            color="var(--warning-color)" 
                        />
                    </div>
                </>
            )}

            {/* --- REVENUE REPORT TABLE --- */}
            <h2 style={{ marginBottom: '20px', fontSize: '1.5rem', fontWeight: 700 }}>Event Revenue Report</h2>
            {reportData.length > 0 ? (
                <div className="table-responsive" style={{ marginBottom: '40px' }}>
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Event Name</th>
                                <th>Venue</th>
                                <th style={{ textAlign: 'center' }}>Total Bookings</th>
                                <th style={{ textAlign: 'center' }}>Tickets Sold</th>
                                <th>Total Revenue</th>
                            </tr>
                        </thead>
                        <tbody>
                            {reportData.map((row, index) => (
                                <tr key={index}>
                                    <td>{row.event_name}</td>
                                    <td>{row.venue_name}</td>
                                    <td style={{ textAlign: 'center' }}>{row.total_bookings}</td>
                                    <td style={{ textAlign: 'center' }}>{row.tickets_sold}</td>
                                    <td style={{ fontWeight: 600 }}>{formatCurrency(row.total_revenue)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="card" style={{ textAlign: 'center', padding: '40px 32px', marginBottom: '40px' }}>
                    <p style={{ fontSize: '16px', color: 'var(--subtle-text-color)' }}>No event revenue data to display.</p>
                </div>
            )}
            
            {/* --- RECENT ACTIVITY/CHANGES MADE --- */}
            {analyticsData?.recentActivity?.length > 0 && (
                <>
                    <h2 style={{ marginBottom: '20px', fontSize: '1.5rem', fontWeight: 700 }}>Recent Activity (Payments)</h2>
                    <div className="card" style={{ padding: '20px' }}>
                        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                            {analyticsData.recentActivity.map((activity) => (
                                <li key={activity.payment_id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #eee' }}>
                                    <span style={{ fontWeight: 500 }}>{activity.payment_method} Payment - Booking {activity.booking_id}</span>
                                    <span style={{ color: 'var(--success-color)', fontWeight: 600 }}>{formatCurrency(activity.amount)}</span>
                                    <span style={{ fontSize: '0.85rem', color: 'var(--subtle-text-color)' }}>
                                        {new Date(activity.payment_time).toLocaleString()}
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <p style={{ marginTop: '15px', fontSize: '0.85rem', color: 'var(--subtle-text-color)', textAlign: 'center' }}>*Showing the 5 most recent payment transactions.</p>
                    </div>
                </>
            )}
        </div>
    );
};

export default AdminReport;