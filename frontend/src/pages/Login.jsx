import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:4000';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  
  // Get return path from navigation state or default to home
  const returnTo = location.state?.returnTo || '/';
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Split name into first and last name
      const nameParts = formData.name.trim().split(' ');
      const first_name = nameParts[0] || '';
      const last_name = nameParts.slice(1).join(' ') || '';

      if (!first_name || !formData.email) {
        setError('Please provide both name and email.');
        setLoading(false);
        return;
      }

      // Check if customer exists by email
      const checkRes = await fetch(`${API_URL}/api/customers/email/${encodeURIComponent(formData.email)}`);
      
      let customer_id;
      if (checkRes.ok) {
        // Customer exists, get their ID
        const customerData = await checkRes.json();
        customer_id = customerData.customer_id;
        
        // Update customer info if phone was provided
        if (formData.phone) {
          await fetch(`${API_URL}/api/customers/${customer_id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone: formData.phone }),
          });
        }
      } else {
        // Create new customer
        const createRes = await fetch(`${API_URL}/api/customers`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            first_name,
            last_name,
            email: formData.email,
            phone: formData.phone || null,
          }),
        });
        
        if (!createRes.ok) {
          const errorData = await createRes.json();
          throw new Error(errorData.error || 'Failed to create account');
        }
        
        const customerData = await createRes.json();
        customer_id = customerData.customer_id;
      }

      // Login user
      login({
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        customer_id,
      });

      // Redirect to the page they came from or home
      navigate(returnTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <h1>Welcome to Concert Management</h1>
          <p>Sign in to book tickets and manage your bookings</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="name">Full Name</label>
            <input
              id="name"
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Enter your full name"
              className="input"
              required
              autoFocus
            />
          </div>

          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="Enter your email"
              className="input"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="phone">Phone Number (Optional)</label>
            <input
              id="phone"
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="Enter your phone number"
              className="input"
            />
          </div>

          {error && (
            <div className="feedback-error">
              {error}
            </div>
          )}

          <button type="submit" className="button button-primary" disabled={loading}>
            {loading ? (
              <span className="button-loading">
                <span className="spinner"></span>
                Signing in...
              </span>
            ) : (
              'Sign In'
            )}
          </button>

          <p className="login-footer">
            By signing in, you agree to our terms of service and privacy policy.
          </p>
        </form>
      </div>
    </div>
  );
}

