import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const API_URL = 'http://localhost:4000';

export default function Venues() {
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchVenues = async () => {
      try {
        const response = await fetch(`${API_URL}/api/venues`);
        if (!response.ok) throw new Error('Failed to fetch venues');
        const data = await response.json();
        setVenues(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchVenues();
  }, []);

  if (loading) {
    return (
      <div className="loading-spinner-container">
        <div className="spinner-large"></div>
        <p>Loading venues...</p>
      </div>
    );
  }

  if (error) {
    return <div className="feedback-error">Error: {error}</div>;
  }

  const formatAddress = (venue) => {
    const parts = [];
    if (venue.address) parts.push(venue.address);
    if (venue.city) parts.push(venue.city);
    if (venue.state) parts.push(venue.state);
    if (venue.postal_code) parts.push(venue.postal_code);
    if (venue.country) parts.push(venue.country);
    return parts.join(', ') || 'Address not available';
  };

  return (
    <div>
      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ marginBottom: '12px', fontSize: '2.5rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
          Our Venues
        </h1>
        <p style={{ color: 'var(--subtle-text-color)', fontSize: '16px' }}>
          Discover our premium concert venues and upcoming events
        </p>
      </div>

      {venues.length > 0 ? (
        <div className="venues-grid">
          {venues.map(venue => (
            <div key={venue.venue_id} className="venue-card">
              <div className="venue-card-header">
                <h2>{venue.venue_name}</h2>
                {venue.event_count > 0 && (
                  <span className="venue-badge">
                    {venue.event_count} {venue.event_count === 1 ? 'Event' : 'Events'}
                  </span>
                )}
              </div>
              
              <div className="venue-details">
                <div className="venue-detail-item">
                  <span className="venue-icon">📍</span>
                  <div className="venue-detail-content">
                    <span className="venue-detail-label">Location</span>
                    <span className="venue-detail-value">{formatAddress(venue)}</span>
                  </div>
                </div>

                {venue.capacity && (
                  <div className="venue-detail-item">
                    <span className="venue-icon">👥</span>
                    <div className="venue-detail-content">
                      <span className="venue-detail-label">Capacity</span>
                      <span className="venue-detail-value">{venue.capacity.toLocaleString()} seats</span>
                    </div>
                  </div>
                )}

                {venue.zone_count > 0 && (
                  <div className="venue-detail-item">
                    <span className="venue-icon">🎫</span>
                    <div className="venue-detail-content">
                      <span className="venue-detail-label">Seating Zones</span>
                      <span className="venue-detail-value">{venue.zone_count} zones</span>
                    </div>
                  </div>
                )}

                {venue.contact_phone && (
                  <div className="venue-detail-item">
                    <span className="venue-icon">📞</span>
                    <div className="venue-detail-content">
                      <span className="venue-detail-label">Contact</span>
                      <span className="venue-detail-value">{venue.contact_phone}</span>
                    </div>
                  </div>
                )}

                {venue.contact_email && (
                  <div className="venue-detail-item">
                    <span className="venue-icon">✉️</span>
                    <div className="venue-detail-content">
                      <span className="venue-detail-label">Email</span>
                      <span className="venue-detail-value">{venue.contact_email}</span>
                    </div>
                  </div>
                )}
              </div>

              {venue.event_count > 0 && (
                <Link to={`/venues/${venue.venue_id}/events`} className="venue-link">
                  <button className="button button-primary" style={{ width: '100%', marginTop: '20px' }}>
                    View Upcoming Events
                  </button>
                </Link>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="card" style={{ textAlign: 'center', padding: '60px 32px' }}>
          <p style={{ fontSize: '18px', color: 'var(--subtle-text-color)' }}>
            No venues found. Please check back later.
          </p>
        </div>
      )}
    </div>
  );
}
