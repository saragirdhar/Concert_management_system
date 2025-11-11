import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:4000';

// --- NEW Cancellation Modal Component ---
const CancellationModal = ({ booking, onClose, onConfirm, isCancelling }) => {
    const [reason, setReason] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        onConfirm(booking.booking_id, reason);
    };

    return (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
            <div className="card modal-content" style={{ padding: '30px', minWidth: '400px', maxWidth: '90%', background: 'white', borderRadius: '10px' }}>
                <h3 style={{ borderBottom: '1px solid #eee', paddingBottom: '10px', marginBottom: '20px' }}>
                    Cancel Booking {booking.booking_id}
                </h3>
                
                <p style={{ color: 'var(--subtle-text-color)' }}>
                    Are you sure you want to cancel your booking for **{booking.event_name}**? 
                </p>
                <p style={{ fontWeight: 'bold', color: booking.status === 'PAID' ? 'var(--warning-color)' : 'var(--text-color)' }}>
                    {booking.status === 'PAID' 
                        ? `A refund of $${parseFloat(booking.total_price || 0).toFixed(2)} will be initiated.`
                        : `No refund is required (Status: ${booking.status}).`
                    }
                </p>

                <form onSubmit={handleSubmit}>
                    <div className="form-group" style={{ marginBottom: '20px' }}>
                        <label htmlFor="cancellation-reason" style={{ display: 'block', marginBottom: '8px', fontWeight: 600 }}>Reason for Cancellation</label>
                        <textarea
                            id="cancellation-reason"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="Enter reason here..."
                            style={{ width: '100%', minHeight: '80px', padding: '10px', resize: 'vertical', border: '1px solid #ccc', borderRadius: '5px' }}
                            required
                            disabled={isCancelling}
                        />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                        <button type="button" onClick={onClose} className="button button-secondary" disabled={isCancelling}>
                            Keep Booking
                        </button>
                        <button type="submit" className="button button-danger" disabled={isCancelling || !reason.trim()}>
                            {isCancelling ? 'Processing...' : 'Confirm Cancel'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};


export default function Bookings() {
  const { user, isAuthenticated } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // NEW CANCELLATION STATE
  const [cancelModal, setCancelModal] = useState({
      isOpen: false,
      booking: null,
      isCancelling: false,
      cancellationError: null,
  });


  const isAuth = isAuthenticated ?? !!user?.customer_id; 

  const fetchBookings = useCallback(async () => {
    // If not authenticated, stop execution
    if (!user?.customer_id) {
      setError("Authentication required to view bookings.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setBookings([]);

    try {
      // NOTE: server.js must be updated to include 'e.start_datetime' in the query
      const response = await fetch(`${API_URL}/api/bookings/customer/${user.customer_id}`);
      
      if (!response.ok) {
        if (response.status === 404) {
             setBookings([]);
             return;
        }

        const errorData = await response.json();
        throw new Error(errorData.error || `Failed with status: ${response.status}`);
      }
      const data = await response.json();
      setBookings(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user?.customer_id]);

  useEffect(() => {
    if (isAuth) {
      fetchBookings();
    } else {
      setLoading(false);
      setBookings([]);
      setError(null);
    }
  }, [isAuth, fetchBookings]); 
  
  // --- NEW CANCELLATION HANDLERS ---
  const handleCancelClick = (booking) => {
      setCancelModal({
          isOpen: true,
          booking: booking,
          isCancelling: false,
          cancellationError: null,
      });
      setError(null); // Clear main page error
  };
  
  const handleCancelConfirm = async (bookingId, reason) => {
      setCancelModal(prev => ({ ...prev, isCancelling: true, cancellationError: null }));
      
      try {
          const response = await fetch(`${API_URL}/api/bookings/${bookingId}/cancel`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ reason: reason }),
          });
          
          const result = await response.json();
          
          if (!response.ok) {
              throw new Error(result.error || 'Failed to cancel booking.');
          }
          
          // Success: Close modal, show success on main page, and refresh bookings
          setCancelModal({ isOpen: false, booking: null, isCancelling: false, cancellationError: null });
          
          // Display success message for refund
          const successMessage = result.refund_status.includes('initiated') 
            ? `${result.message} ${result.refund_status}` 
            : result.message;
            
          setError(successMessage); // Re-use error state for general feedback/success message
          fetchBookings(); // Refresh the list
          
      } catch (err) {
          setCancelModal(prev => ({ 
              ...prev, 
              isCancelling: false, 
              cancellationError: err.message || 'An unknown error occurred during cancellation.' 
          }));
      }
  };


  const getStatusBadgeClass = (status) => {
    const statusMap = {
      'PENDING': 'status-pending',
      'CONFIRMED': 'status-confirmed',
      'PAID': 'status-paid',
      'CANCELLED': 'status-cancelled',
      'REFUNDED': 'status-refunded'
    };
    return statusMap[status] || 'status-pending';
  };

  // --- RENDERING LOGIC ---

  // RENDER 1: Not Logged In
  if (!user) {
    return (
      <div style={{ padding: '60px 32px', textAlign: 'center' }}>
        <h1 style={{ marginBottom: '16px' }}>My Bookings</h1>
        <div className="card feedback-error" style={{ border: '1px solid var(--accent-color)', background: 'var(--background-color-light)' }}>
          <h2 style={{ color: 'var(--accent-color)', margin: '0 0 8px 0', fontSize: '1.5rem' }}>Access Denied</h2>
          <p style={{ margin: 0, fontSize: '16px' }}>
            Please log in to view your booking history.
          </p>
        </div>
      </div>
    );
  }

  // RENDER 2: Logged In (Continue with existing component logic)
  return (
    <div>
      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ marginBottom: '12px', fontSize: '2.5rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
          My Bookings
        </h1>
        <p style={{ color: 'var(--subtle-text-color)', fontSize: '16px' }}>
          View your booking history and details
        </p>
      </div>
      
      {/* Cancellation Modal is rendered outside the main flow */}
      {cancelModal.isOpen && (
          <CancellationModal 
              booking={cancelModal.booking}
              onClose={() => setCancelModal({ isOpen: false, booking: null, isCancelling: false, cancellationError: null })}
              onConfirm={handleCancelConfirm}
              isCancelling={cancelModal.isCancelling}
          />
      )}
      
      <div className="card" style={{ marginBottom: '24px', background: 'var(--background-color)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <p style={{ margin: 0, fontWeight: 600, color: 'var(--text-color)' }}>Logged in as: {user.name}</p>
            <p style={{ margin: '4px 0 0 0', fontSize: '14px', color: 'var(--subtle-text-color)' }}>Email: {user.email}</p>
          </div>
          <button onClick={fetchBookings} className="button button-small" disabled={loading}>
            Refresh Bookings
          </button>
        </div>
      </div>

      {loading && (
        <div className="loading-spinner-container">
          <div className="spinner-large"></div>
          <p>Loading your bookings...</p>
        </div>
      )}

      {/* Show specific error/success message from cancellation OR initial fetch error */}
      {(error || cancelModal.cancellationError) && (
        <div className={`feedback-${cancelModal.cancellationError ? 'error' : 'success'}`} style={{ marginBottom: '20px' }}>
          {error || `Cancellation Failed: ${cancelModal.cancellationError}`}
        </div>
      )}

      {bookings.length > 0 && (
        <div style={{ marginTop: '24px' }}>
          <h2 style={{ marginBottom: '24px', fontSize: '1.5rem', fontWeight: 700 }}>
            Your Bookings ({bookings.length})
          </h2>
          <div className="bookings-grid">
            {bookings.map(booking => (
              <div key={booking.booking_id} className="booking-card-detail">
                <div className="booking-card-header">
                  <h3>{booking.event_name}</h3>
                  <span className={`status-badge ${getStatusBadgeClass(booking.status)}`}>
                    {booking.status}
                  </span>
                </div>
                <div className="booking-info">
                  <div className="booking-info-row">
                    <span className="booking-info-label">📍 Venue</span>
                    <span className="booking-info-value">{booking.venue_name}</span>
                  </div>
                  
                  {/* MODIFIED: Event Date and Time Row (Uses start_datetime from backend) */}
                  {booking.start_datetime && (
                    <div className="booking-info-row">
                      <span className="booking-info-label">🗓️ Event Date</span>
                      <span className="booking-info-value small-text">
                        {new Date(booking.start_datetime).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                  )}
                  {/* END MODIFIED ROW */}
                  
                  <div className="booking-info-row">
                    <span className="booking-info-label">🎫 Zone</span>
                    <span className="booking-info-value">{booking.zone_name}</span>
                  </div>
                  <div className="booking-info-row">
                    <span className="booking-info-label">🎟️ Tickets</span>
                    <span className="booking-info-value">{booking.quantity}</span>
                  </div>
                  <div className="booking-info-row">
                    <span className="booking-info-label">💰 Total Price</span>
                    <span className="booking-info-value price-value">${parseFloat(booking.total_price || 0).toFixed(2)}</span>
                  </div>
                  <div className="booking-info-row">
                    <span className="booking-info-label">🆔 Booking ID</span>
                    <span className="booking-info-value booking-id-small">{booking.booking_id}</span>
                  </div>
                  {booking.booking_time && (
                    <div className="booking-info-row">
                      <span className="booking-info-label">📅 Booked On</span>
                      <span className="booking-info-value small-text">
                        {new Date(booking.booking_time).toLocaleString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                  )}
                </div>
                
                {/* NEW: Cancellation Button */}
                {['PENDING', 'CONFIRMED', 'PAID'].includes(booking.status) && (
                    <div style={{ marginTop: '20px', paddingTop: '15px', borderTop: '1px solid #eee' }}>
                        <button 
                            onClick={() => handleCancelClick(booking)}
                            className="button button-danger"
                            style={{ width: '100%' }}
                            disabled={loading} // Disable if refreshing
                        >
                            Cancel Booking
                        </button>
                    </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && !error && bookings.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: '60px 32px' }}>
          <p style={{ fontSize: '18px', color: 'var(--subtle-text-color)' }}>
            You don't have any bookings yet. Start booking tickets to see them here!
          </p>
        </div>
      )}
    </div>
  );
}