import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:4000';

// --- Helper Component for a cleaner look ---
const FeedbackMessage = ({ type, message }) => {
  const className = type === 'error' ? 'feedback-error' : 'feedback-success';
  return <div className={className}>{message}</div>;
};

// --- New/Updated Loading Spinner Component ---
const ProcessingSpinner = ({ message }) => (
    <div className="loading-spinner-container">
      <div className="spinner-large" style={{ borderTopColor: 'var(--accent-color)' }}></div>
      <p style={{ marginTop: '15px', fontSize: '1.1rem' }}>{message}</p>
    </div>
);

// --- New/Updated Success Component ---
const BookingSuccess = ({ bookingId, bookingInfo, user, onNewBooking }) => {
  const bookingStatus = bookingInfo?.status || 'PAID';
  const displayStatus = bookingStatus === 'PENDING' ? 'COD Pending' : 'Confirmed';

  return (
    <div className="booking-success" style={{ textAlign: 'center', padding: '40px 20px' }}>
      <div className="success-icon" style={{ fontSize: '80px', color: 'var(--success-color)', marginBottom: '20px' }}>
        {/* Big Tick in the center */}
        ✓
      </div>
      <h2 style={{ fontSize: '2rem', marginBottom: '10px' }}>Booking Confirmed!</h2>
      <p className="success-message-text" style={{ color: 'var(--subtle-text-color)', marginBottom: '30px' }}>
        Your tickets are booked. {bookingStatus === 'PENDING' ? 'Payment is pending upon delivery (COD).' : 'Payment was successful!'}
      </p>

      <div className="booking-details-card" style={{ maxWidth: '400px', margin: '0 auto 30px auto', border: '1px solid #ccc', borderRadius: '10px', padding: '20px', textAlign: 'left' }}>
        <div className="booking-detail-row highlight-row" style={{ marginBottom: '15px' }}>
          <span className="detail-label" style={{ fontWeight: 600 }}>Booking ID:</span>
          <span className="detail-value booking-id-large" style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--primary-color)' }}>{bookingId}</span>
        </div>
        {bookingInfo && (
          <>
            <div className="booking-detail-row" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span className="detail-label">Zone:</span>
              <span className="detail-value">{bookingInfo.zone.zone_name}</span>
            </div>
            <div className="booking-detail-row" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span className="detail-label">Tickets:</span>
              <span className="detail-value">{bookingInfo.quantity}</span>
            </div>
            <div className="booking-detail-row" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
              <span className="detail-label">Total Amount:</span>
              <span className="detail-value price-highlight" style={{ fontWeight: 600 }}>${bookingInfo.totalPrice}</span>
            </div>
          </>
        )}
        <div className="booking-detail-row" style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span className="detail-label">Status:</span>
          <span className={`detail-value status-badge ${bookingStatus === 'PENDING' ? 'status-pending' : 'status-paid'}`} style={{ fontWeight: 600, padding: '4px 8px', borderRadius: '4px', background: bookingStatus === 'PENDING' ? 'rgba(255, 165, 0, 0.2)' : 'rgba(0, 128, 0, 0.2)', color: bookingStatus === 'PENDING' ? 'orange' : 'green' }}>
            {displayStatus}
          </span>
        </div>
      </div>

      <p className="booking-id-note" style={{ color: 'var(--text-color)', marginBottom: '15px' }}>
        Check your booking history in **My Bookings** for full details.
      </p>

      <div className="success-actions">
        <button onClick={onNewBooking} className="button button-primary">
          Book More Tickets
        </button>
      </div>
    </div>
  );
};


export default function Event() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  // --- State Management ---
  const [event, setEvent] = useState(null);
  const [zones, setZones] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [venueInfo, setVenueInfo] = useState(null); // NEW STATE for Venue Details
  
  // State for the booking form itself
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [quantity, setQuantity] = useState(1);
  
  // Get customer info from auth context
  const getCustomerInfo = () => {
    // This now relies ONLY on the data stored in the AuthContext
    if (user) {
      const nameParts = user.name.split(' ');
      return {
        first_name: nameParts[0] || '',
        last_name: nameParts.slice(1).join(' ') || '',
        email: user.email || '',
        phone: user.phone || '',
        // The customer_id might be stale/missing, so we rely on the DB fetch in handlePaymentSubmit
        customer_id: user.customer_id || null, 
      };
    }
    return null;
  };
  
  // A single state to manage the submission lifecycle
  const [submissionState, setSubmissionState] = useState({
    status: 'idle', // 'idle' | 'payment' | 'processing_payment' | 'submitting' | 'success' | 'error'
    message: '',
    bookingId: null,
    bookingData: null, // Store booking data before payment
  });
  
  // Payment form state
  const [paymentData, setPaymentData] = useState({
    cardNumber: '',
    cardName: '',
    expiryDate: '',
    cvv: '',
    paymentMethod: 'CARD', // Default to CARD
  });

  // --- Data Fetching Effect ---
  useEffect(() => {
    const fetchEventDetails = async () => {
      setIsLoading(true);
      setSubmissionState({ status: 'idle', message: '' }); 
      
      try {
        // 1. Fetch event first
        const eventRes = await fetch(`${API_URL}/api/events/${id}`);
        if (!eventRes.ok) {
          const errorData = await eventRes.json().catch(() => ({}));
          throw new Error(errorData.error || `Failed to fetch event: ${eventRes.status} ${eventRes.statusText}`);
        }
        const eventData = await eventRes.json();
        setEvent(eventData);
        
        // 2. Fetch Venue Details (MODIFIED: Added logic to fetch venue)
        if (eventData.venue_id) {
            const venueRes = await fetch(`${API_URL}/api/venues/${eventData.venue_id}`);
            if (venueRes.ok) {
                const venueDetails = await venueRes.json();
                setVenueInfo(venueDetails);
            }
        }
        
        // 3. Fetch Zones
        let zonesData = [];
        let zonesError = null;
        
        try {
          const zonesRes = await fetch(`${API_URL}/api/events/${id}/zones`);
          
          if (!zonesRes.ok) {
            const errorData = await zonesRes.json().catch(() => ({}));
            zonesError = errorData.error || `Failed to fetch zones: ${zonesRes.status} ${zonesRes.statusText}`;
            const retryRes = await fetch(`${API_URL}/api/events/${id}/zones`);
            if (retryRes.ok) {
              zonesData = await retryRes.json();
            } else {
              throw new Error(zonesError);
            }
          } else {
            zonesData = await zonesRes.json();
          }
        } catch (zoneErr) {
          zonesError = zoneErr.message;
        }
        
        setZones(zonesData || []);

        if (zonesData && zonesData.length > 0) {
        const firstAvailableZone = zonesData.find(z => z.available_qty > 0);
        if (firstAvailableZone) {
            setSelectedZoneId(firstAvailableZone.event_zone_id.toString());
          } else {
            setSelectedZoneId(zonesData[0].event_zone_id.toString());
          }
        }
        
        if (zonesError && zonesData.length === 0) {
          setSubmissionState({ 
            status: 'error', 
            message: `Could not load ticket zones. ${zonesError} Please refresh the page or contact support.` 
          });
        }

      } catch (err) {
        setSubmissionState({ 
          status: 'error', 
          message: `Error: ${err.message}. Please check if the event exists and try again.` 
        });
        setEvent(null);
        setZones([]);
      } finally {
        setIsLoading(false);
      }
    };
    
    if (id) {
    fetchEventDetails();
    }
  }, [id]);


  // --- Event Handlers (Updated for COD/UPI) ---
  const handleProceedToPayment = (e) => {
    e.preventDefault();
    
    if (!isAuthenticated || !user) {
      navigate('/login', { state: { returnTo: `/events/${id}` } });
      return;
    }

    const selectedZone = zones.find(z => z.event_zone_id === parseInt(selectedZoneId));
    if (!selectedZone) {
      setSubmissionState({ status: 'error', message: 'Please select a valid ticket zone.' });
      return;
    }
    if (quantity > selectedZone.available_qty) {
      setSubmissionState({ status: 'error', message: `Only ${selectedZone.available_qty} tickets are available for this zone.` });
      return;
    }

    // Reset submission message and move to payment step
    setSubmissionState({ 
      status: 'payment', 
      message: '',
      bookingData: {
        zone: selectedZone,
        quantity: quantity,
        totalPrice: totalPrice,
        event_name: event?.event_name,
      }
    });
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    
    let customerInfo = getCustomerInfo(); // Get local session data
    const bookingInfo = submissionState.bookingData;

    try {
      // --- START MODIFIED LOGIC: Customer Verification ---
      if (!customerInfo || !customerInfo.email) {
        throw new Error('Customer session expired or invalid. Please log out and log back in.');
      }
      
      // Attempt to FETCH the customer by email to get the most accurate, current customer_id
      const customerRes = await fetch(`${API_URL}/api/customers/email/${encodeURIComponent(customerInfo.email)}`);
      
      if (!customerRes.ok) {
        // Customer NOT found in DB -> MUST register them
        const registerRes = await fetch(`${API_URL}/api/customers`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                first_name: customerInfo.first_name, 
                last_name: customerInfo.last_name, 
                email: customerInfo.email,
                phone: customerInfo.phone || 'N/A', 
                address: customerInfo.address || 'N/A' 
            }),
        });
        
        if (!registerRes.ok) {
             const errorData = await registerRes.json();
             throw new Error(errorData.error || 'Failed to create customer record in DB.');
        }
        const newCustomerData = await registerRes.json();
        
        // Update customerInfo with the new/correct customer_id
        customerInfo = { ...customerInfo, customer_id: newCustomerData.customer_id };
        
      } else {
        // Customer IS found -> update customerInfo with the ID from the database
        const existingCustomerData = await customerRes.json();
        customerInfo = { ...customerInfo, customer_id: existingCustomerData.customer_id };
      }
      
      if (!customerInfo.customer_id) {
         throw new Error('Could not resolve a valid Customer ID for booking.');
      }
      // --- END MODIFIED LOGIC ---

      if (!bookingInfo) {
        throw new Error('Booking information not found. Please start over.');
      }
      
      // Client-side validation for UPI/Card (COD is always valid)
      if (paymentData.paymentMethod === 'UPI' && (!paymentData.cardNumber || paymentData.cardNumber.indexOf('@') === -1)) {
         throw new Error('Please enter a valid UPI ID (e.g., name@bank).');
      }
      if (paymentData.paymentMethod === 'CARD' && (!paymentData.cardNumber || !paymentData.cvv || !paymentData.expiryDate)) {
         throw new Error('Please fill in all card details.');
      }
      
      setSubmissionState({ ...submissionState, status: 'processing_payment', message: 'Submitting booking...' });

      // Step 1: Create the booking first (status will be PENDING)
      const bookingRes = await fetch(`${API_URL}/api/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // USE THE VERIFIED CUSTOMER ID
          customer_id: customerInfo.customer_id, 
          event_zone_id: parseInt(selectedZoneId),
          quantity: parseInt(bookingInfo.quantity, 10),
        }),
      });
      const bookingData = await bookingRes.json();

      if (!bookingRes.ok) throw new Error(bookingData.error || 'Failed to create booking.');

      // --- Payment Logic based on Method ---
      let finalStatus = 'PENDING';
      let paymentResult = null;

      if (paymentData.paymentMethod !== 'COD') {
        setSubmissionState({ ...submissionState, status: 'processing_payment', message: 'Processing online payment...' });

        // Step 2: Process payment (for CARD/UPI/etc.)
        const paymentRes = await fetch(`${API_URL}/api/payments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            booking_id: bookingData.booking_id,
            payer_name: `${customerInfo.first_name} ${customerInfo.last_name}`,
            amount: parseFloat(bookingData.total_price),
            payment_method: paymentData.paymentMethod,
            status: 'SUCCESS', // Simulated successful payment
            external_reference: `${paymentData.paymentMethod}_${Date.now()}`,
          }),
        });

        if (!paymentRes.ok) {
          const paymentError = await paymentRes.json();
          throw new Error(paymentError.error || 'Online Payment Failed. Booking is PENDING.');
        }

        paymentResult = await paymentRes.json();
        finalStatus = 'PAID'; // Status is updated by DB trigger after payment is created

      } else {
        // COD: Booking remains PENDING for now. Payment not created.
        setSubmissionState({ ...submissionState, status: 'processing_payment', message: 'Booking confirmed (Payment on Delivery)...' });
        finalStatus = 'PENDING';
        // Simulate a small delay for user feedback
        await new Promise(resolve => setTimeout(resolve, 1000)); 
      }
      
      // Step 3: On success, show confirmation
      setSubmissionState({ 
        status: 'success', 
        message: `Booking created successfully!`,
        bookingId: bookingData.booking_id,
        bookingData: {
          ...bookingInfo,
          booking_id: bookingData.booking_id,
          payment_id: paymentResult?.payment_id,
          totalPrice: bookingData.total_price, // Use actual total_price from backend
          status: finalStatus // Use the final determined status
        }
      });
      
      // Refresh zones to update availability
      const zonesRes = await fetch(`${API_URL}/api/events/${id}/zones`);
      if (zonesRes.ok) {
        const zonesData = await zonesRes.json();
        setZones(zonesData);
      }

    } catch (err) {
      setSubmissionState({ 
        status: 'error', 
        message: `Booking/Payment Failed: ${err.message}. Please try again.`,
        bookingData: submissionState.bookingData 
      });
    }
  };

  const handlePaymentChange = (e) => {
    // ... (No change here) ...
    const { name, value } = e.target;
    let formattedValue = value;
    
    // Format card number with spaces
    if (name === 'cardNumber' && paymentData.paymentMethod === 'CARD') {
      const cleaned = value.replace(/\s/g, '');
      formattedValue = cleaned.replace(/(.{4})/g, '$1 ').trim();
    }
    
    // Format expiry date
    if (name === 'expiryDate') {
      const cleaned = value.replace(/\D/g, '');
      if (cleaned.length >= 2) {
        formattedValue = cleaned.substring(0, 2) + '/' + cleaned.substring(2, 4);
      } else {
        formattedValue = cleaned;
      }
    }
    
    setPaymentData({ ...paymentData, [name]: formattedValue });
  };
  
  const handlePaymentMethodChange = (e) => {
    // When payment method changes, reset relevant fields
    setPaymentData({ 
        ...paymentData, 
        paymentMethod: e.target.value,
        cardNumber: '', // Clear card/upi details
        cardName: '',
        cvv: '',
        expiryDate: '',
    });
    setSubmissionState({ ...submissionState, message: '' });
  };

  const handleBackToSeats = () => {
    setSubmissionState({ status: 'idle', message: '', bookingData: null });
    setPaymentData({
      cardNumber: '',
      cardName: '',
      expiryDate: '',
      cvv: '',
      paymentMethod: 'CARD',
    });
  };
  
  const resetForm = () => {
    setSubmissionState({ status: 'idle', message: '', bookingId: null, bookingData: null });
    setSelectedZoneId('');
    setQuantity(1);
    // Optional: full page reload to clear all state
    // window.location.reload();
  };


  // --- Render Logic ---
  if (isLoading) {
    return (
      <div className="container">
        <ProcessingSpinner message="Loading event details..." />
      </div>
    );
  }

  // Blank Page Fix (Already done in previous step)
  if (!event) {
    // ... (Show not found message) ...
    return (
      <div className="container" style={{ padding: '60px 32px', textAlign: 'center' }}>
        <h1 style={{ color: 'var(--error-color)', marginBottom: '16px' }}>Event Not Found</h1>
        {submissionState.status === 'error' && <FeedbackMessage type="error" message={submissionState.message} />}
        <p style={{ fontSize: '18px', color: 'var(--subtle-text-color)' }}>
          The event you are looking for does not exist or an error occurred during loading.
        </p>
        <button 
          onClick={() => navigate('/')} 
          className="button button-primary"
          style={{ marginTop: '20px' }}
        >
          Back to All Events
        </button>
      </div>
    );
  }

  const selectedZone = zones.find(z => z.event_zone_id === parseInt(selectedZoneId));
  const totalPrice = selectedZone ? (selectedZone.price * quantity).toFixed(2) : '0.00';

  const renderBookingForm = () => {
    // ... (No major change here, using the fixed form logic) ...
    const customerInfo = getCustomerInfo();
    
    return (
    <form onSubmit={(e) => e.preventDefault()}> 
        {/* MODIFIED: Venue Context Card */}
        {venueInfo && (
            <div className="card venue-context-card" style={{ marginBottom: '20px', padding: '15px', borderLeft: '4px solid var(--accent-color)' }}>
                <h3 style={{ margin: '0 0 5px 0', fontSize: '1.2rem', color: 'var(--text-color)' }}>
                    📍 {venueInfo.venue_name}
                </h3>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--subtle-text-color)' }}>
                    {venueInfo.address}, {venueInfo.city}
                </p>
            </div>
        )}
        {/* END MODIFIED: Venue Context Card */}
        
        {!isAuthenticated ? (
          <div className="login-prompt-card">
            <h3>Please Login to Book Tickets</h3>
            <p>You need to be logged in to book tickets for this event.</p>
            <button 
              type="button" 
              onClick={() => navigate('/login', { state: { returnTo: `/events/${id}` } })}
              className="button button-primary"
            >
              Go to Login
            </button>
          </div>
        ) : customerInfo ? (
      <fieldset disabled={submissionState.status === 'submitting'}>
        <legend>1. Your Details</legend>
            <div className="user-info-display">
              <div className="user-info-item">
                <span className="user-info-label">Name:</span>
                <span className="user-info-value">{customerInfo.first_name} {customerInfo.last_name}</span>
              </div>
              <div className="user-info-item">
                <span className="user-info-label">Email:</span>
                <span className="user-info-value">{customerInfo.email}</span>
              </div>
              {customerInfo.phone && (
                <div className="user-info-item">
                  <span className="user-info-label">Phone:</span>
                  <span className="user-info-value">{customerInfo.phone}</span>
                </div>
              )}
            </div>
      </fieldset>
        ) : null}
      
      <fieldset disabled={submissionState.status === 'submitting'}>
        <legend>2. Select Your Seating Zone</legend>
        {!isAuthenticated && (
          <div className="info-message" style={{ marginBottom: '20px', padding: '12px', background: 'rgba(59, 130, 246, 0.1)', borderRadius: '8px', color: 'var(--info-color)', fontSize: '14px' }}>
            💡 Login to book tickets. You can view available zones below.
          </div>
        )}
        {zones.length > 0 ? (
          <div className="zones-grid">
            {zones.map(zone => {
              const isSelected = selectedZoneId === zone.event_zone_id.toString();
              const isSoldOut = (zone.available_qty || 0) === 0;
              const availableQty = zone.available_qty || 0;
              const zonePrice = parseFloat(zone.price) || 0;
              const zoneCapacity = zone.capacity || availableQty;
              
              return (
                <div
                  key={zone.event_zone_id}
                  className={`zone-card ${isSelected ? 'zone-card-selected' : ''} ${isSoldOut ? 'zone-card-soldout' : ''}`}
                  onClick={() => !isSoldOut && isAuthenticated && setSelectedZoneId(zone.event_zone_id.toString())}
                  style={{ cursor: !isSoldOut && isAuthenticated ? 'pointer' : 'not-allowed' }}
                >
                  <div className="zone-header">
                    <h3>{zone.zone_name || 'Unnamed Zone'}</h3>
                    {isSoldOut && <span className="badge badge-soldout">Sold Out</span>}
                    {!isSoldOut && isSelected && <span className="badge badge-selected">Selected</span>}
                  </div>
                  <div className="zone-details">
                    <div className="zone-price">${zonePrice.toFixed(2)}</div>
                    <div className="zone-availability">
                      {isSoldOut ? (
                        <span className="availability-text soldout">No tickets available</span>
                      ) : (
                        <span className="availability-text available">{availableQty} tickets available</span>
                      )}
                    </div>
                    <div className="zone-capacity">Capacity: {zoneCapacity} seats</div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="no-zones-card">
            <p className="no-zones">Ticket information is not currently available for this event.</p>
            {submissionState.status === 'error' && submissionState.message && (
              <div style={{ marginTop: '16px' }}>
                <p style={{ color: 'var(--error-color)', fontSize: '14px', marginBottom: '12px' }}>
                  {submissionState.message}
                </p>
              </div>
            )}
            <button 
              onClick={() => window.location.reload()} 
              className="button button-secondary"
              style={{ marginTop: '16px' }}
            >
              Refresh Page to Retry
            </button>
          </div>
        )}
        
        {selectedZone && selectedZone.available_qty > 0 && isAuthenticated && (
          <div className="quantity-selector">
            <div className="quantity-header">
              <label htmlFor="quantity">Number of Tickets</label>
              <span className="quantity-hint">Max {Math.min(selectedZone.available_qty, 10)} tickets per booking</span>
            </div>
            <div className="quantity-input-group">
              <button
                type="button"
                className="quantity-btn"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                disabled={quantity <= 1}
                aria-label="Decrease quantity"
              >
                −
              </button>
              <input
                id="quantity"
                type="number"
                value={quantity}
                onChange={e => {
                  const val = parseInt(e.target.value) || 1;
                  const maxQty = Math.min(selectedZone.available_qty, 10);
                  setQuantity(Math.max(1, Math.min(val, maxQty)));
                }}
                min="1"
                max={Math.min(selectedZone.available_qty, 10)}
                className="quantity-input"
                required
              />
              <button
                type="button"
                className="quantity-btn"
                onClick={() => {
                  const maxQty = Math.min(selectedZone.available_qty, 10);
                  setQuantity(Math.min(maxQty, quantity + 1));
                }}
                disabled={quantity >= Math.min(selectedZone.available_qty, 10)}
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
            <div className="quick-add-buttons">
              <button
                type="button"
                className="quick-add-btn"
                onClick={() => {
                  const maxQty = Math.min(selectedZone.available_qty, 10);
                  setQuantity(Math.min(2, maxQty));
                }}
                disabled={quantity >= 2 || selectedZone.available_qty < 2}
              >
                Add 1 More
              </button>
              <button
                type="button"
                className="quick-add-btn"
                onClick={() => {
                  const maxQty = Math.min(selectedZone.available_qty, 10);
                  setQuantity(Math.min(3, maxQty));
                }}
                disabled={quantity >= 3 || selectedZone.available_qty < 3}
              >
                Add 2 More
              </button>
              <button
                type="button"
                className="quick-add-btn"
                onClick={() => {
                  const maxQty = Math.min(selectedZone.available_qty, 10);
                  setQuantity(Math.min(5, maxQty));
                }}
                disabled={quantity >= 5 || selectedZone.available_qty < 5}
              >
                Add 4 More
              </button>
            </div>
            <div className="price-summary">
              <div className="price-line">
                <span>{quantity} ticket{quantity > 1 ? 's' : ''} × ${parseFloat(selectedZone.price).toFixed(2)}</span>
                <span className="price-total">${totalPrice}</span>
              </div>
              {quantity > 1 && (
                <div className="savings-note">
                  💰 Booking {quantity} tickets saves you time!
                </div>
              )}
            </div>
          </div>
        )}
      </fieldset>

        {isAuthenticated && selectedZoneId && submissionState.status !== 'payment' && (
          <button 
            type="button" 
            onClick={handleProceedToPayment}
            className="button button-primary" 
            disabled={!selectedZoneId || submissionState.status === 'submitting' || selectedZone?.available_qty === 0}
          >
            Proceed to Payment - ${totalPrice}
      </button>
        )}
    </form>
  );
  };

  const renderPaymentForm = () => {
    const bookingInfo = submissionState.bookingData;
    const isProcessing = submissionState.status === 'processing_payment';

    if (!bookingInfo) return null;

    if (isProcessing) {
      return (
        <div style={{ padding: '40px 0' }}>
          <ProcessingSpinner message={submissionState.message} />
        </div>
      );
    }

    return (
      <div className="payment-container">
        {/* ... Payment Summary Card (No change) ... */}
        <div className="payment-summary-card">
          <h3>Booking Summary</h3>
          <div className="payment-summary-details">
            <div className="summary-row">
              <span>Zone:</span>
              <span><strong>{bookingInfo.zone.zone_name}</strong></span>
            </div>
            <div className="summary-row">
              <span>Tickets:</span>
              <span><strong>{bookingInfo.quantity}</strong></span>
            </div>
            <div className="summary-row">
              <span>Price per ticket:</span>
              <span>${parseFloat(bookingInfo.zone.price).toFixed(2)}</span>
            </div>
            <div className="summary-row total-row">
              <span>Total Amount:</span>
              <span className="total-amount">${bookingInfo.totalPrice}</span>
            </div>
          </div>
        </div>

        <form onSubmit={handlePaymentSubmit} className="payment-form">
          <fieldset disabled={isProcessing}>
            <legend>Payment Details</legend>
            
            <div className="form-group">
              <label htmlFor="paymentMethod">Payment Method</label>
              <select
                id="paymentMethod"
                name="paymentMethod"
                value={paymentData.paymentMethod}
                onChange={handlePaymentMethodChange} // USE NEW HANDLER HERE
                className="input"
                required
              >
                <option value="CARD">Credit/Debit Card (Simulated)</option>
                <option value="UPI">UPI (Simulated)</option>
                <option value="COD">Cash On Delivery (PENDING Booking)</option>
                {/* Removed NETBANKING/WALLET as requested for simplicity */}
              </select>
            </div>

            {/* UPI Payment Fields */}
            {paymentData.paymentMethod === 'UPI' && (
              <>
                <div className="form-group">
                  <label htmlFor="upiId">UPI ID</label>
                  <input
                    id="upiId"
                    name="cardNumber" // Use cardNumber state for simplicity
                    type="text"
                    value={paymentData.cardNumber}
                    onChange={handlePaymentChange}
                    placeholder="yourname@bankupi"
                    className="input"
                    pattern="[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}"
                    title="Enter a valid UPI ID (e.g., name@bankupi)"
                    required
                  />
                </div>
                <div className="info-message">
                    *UPI payment is simulated. Your booking will be marked **PAID**.
                </div>
              </>
            )}

            {/* Card Payment Fields */}
            {paymentData.paymentMethod === 'CARD' && (
              <>
                <div className="form-group">
                  <label htmlFor="cardName">Cardholder Name</label>
                  <input
                    id="cardName"
                    name="cardName"
                    type="text"
                    value={paymentData.cardName}
                    onChange={handlePaymentChange}
                    placeholder="John Doe"
                    className="input"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="cardNumber">Card Number</label>
                  <input
                    id="cardNumber"
                    name="cardNumber"
                    type="text"
                    value={paymentData.cardNumber}
                    onChange={handlePaymentChange}
                    placeholder="1234 5678 9012 3456"
                    className="input"
                    maxLength="19"
                    required
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="expiryDate">Expiry Date</label>
                    <input
                      id="expiryDate"
                      name="expiryDate"
                      type="text"
                      value={paymentData.expiryDate}
                      onChange={handlePaymentChange}
                      placeholder="MM/YY"
                      className="input"
                      maxLength="5"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="cvv">CVV</label>
                    <input
                      id="cvv"
                      name="cvv"
                      type="text"
                      value={paymentData.cvv}
                      onChange={handlePaymentChange}
                      placeholder="123"
                      className="input"
                      maxLength="4"
                      required
                    />
                  </div>
                </div>
                <div className="info-message">
                    *Card payment is simulated. Your booking will be marked **PAID**.
                </div>
              </>
            )}
            
            {/* COD Message */}
            {paymentData.paymentMethod === 'COD' && (
              <div className="info-message" style={{ padding: '15px', background: 'var(--info-background)', color: 'var(--info-color)', border: '1px solid var(--info-border)' }}>
                You have selected **Cash On Delivery**. Your booking will be created with status **PENDING**. You will be required to pay on event entry.
              </div>
            )}


            <div className="payment-security-note">
              <span className="security-icon">🔒</span>
              <span>Your payment is secure and encrypted</span>
            </div>
          </fieldset>

          <div className="payment-actions">
            <button
              type="button"
              onClick={handleBackToSeats}
              className="button button-secondary"
              disabled={isProcessing}
            >
              Back to Seats
            </button>
            <button
              type="submit"
              className="button button-primary"
              disabled={isProcessing}
            >
              {isProcessing ? (
                <span className="button-loading">
                  <span className="spinner"></span>
                  Processing...
                </span>
              ) : (
                `Confirm Booking & ${paymentData.paymentMethod === 'COD' ? 'Pay on Delivery' : `Pay $${bookingInfo.totalPrice}`}`
              )}
            </button>
          </div>
        </form>
      </div>
    );
  };

  const renderSuccessMessage = () => {
    // Pass props to the new dedicated component
    return (
      <BookingSuccess 
        bookingId={submissionState.bookingId} 
        bookingInfo={submissionState.bookingData}
        user={user}
        onNewBooking={resetForm}
      />
    );
  };

  return (
    <div className="event-page">
      <div className="event-header-card">
        <div className="event-header-content">
          <h1 className="event-title">{event.event_name}</h1>
          <div className="event-meta">
            <div className="event-meta-item">
              <span className="meta-icon">📅</span>
              <span>{new Date(event.start_datetime).toLocaleDateString('en-US', { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
              })}</span>
            </div>
            <div className="event-meta-item">
              <span className="meta-icon">🕐</span>
              <span>{new Date(event.start_datetime).toLocaleTimeString('en-US', { 
                hour: '2-digit', 
                minute: '2-digit' 
              })}</span>
            </div>
          </div>
          {event.description && (
            <p className="event-description">{event.description}</p>
          )}
        </div>
      </div>

      <div className="card booking-card">
        <h2 className="section-title">
          {submissionState.status === 'payment' || submissionState.status === 'processing_payment' 
            ? 'Complete Booking' 
            : submissionState.status === 'success' ? 'Booking Successful' : 'Book Your Tickets'}
        </h2>
        
        {/* Display error messages */}
        {submissionState.status === 'error' && (
          <FeedbackMessage type="error" message={submissionState.message} />
        )}
        
        {submissionState.status === 'payment' || submissionState.status === 'processing_payment' ? (
          renderPaymentForm()
        ) : submissionState.status === 'success' ? (
          renderSuccessMessage()
        ) : (
          renderBookingForm()
        )}
      </div>
    </div>
  );
}