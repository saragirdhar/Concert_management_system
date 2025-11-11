import React, { useState, useEffect } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';

const API_URL = 'http://localhost:4000';

export default function Home() {
  const params = useParams();
  const location = useLocation(); // Use useLocation for the path check
  const venueId = params.id; // From /venues/:id/events route
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [venue, setVenue] = useState(null);

  useEffect(() => {
    const fetchEvents = async () => {
      setLoading(true);
      setError(null);
      setEvents([]); // Clear old events

      try {
        let url = `${API_URL}/api/events`;
        let venueData = null;
        
        // Use useLocation().pathname for a clean, reliable check
        const isVenuePage = location.pathname.includes('/venues/');

        if (venueId && isVenuePage) {
          url = `${API_URL}/api/venues/${venueId}/events`;
          
          // Fetch venue info
          const venueRes = await fetch(`${API_URL}/api/venues/${venueId}`);
          if (venueRes.ok) {
            venueData = await venueRes.json();
          } else {
            console.error('Failed to fetch venue details');
          }
        }
        
        const response = await fetch(url);
        
        if (!response.ok) {
           const errorText = await response.text();
           throw new Error(`Failed to fetch events: ${response.status} ${response.statusText} - ${errorText}`);
        }
        
        const data = await response.json();
        
        setEvents(data);
        setVenue(venueData);
        
      } catch (err) {
        console.error('Event Fetch Error:', err);
        setError(err.message);
        setEvents([]);
      } finally {
        setLoading(false);
      }
    };
    
    // FIX: Using location.pathname for reliable re-fetch triggering
    fetchEvents();
  }, [venueId, location.pathname]); 
  
  // NOTE: If this fix doesn't work, the issue is that the database query for /api/events 
  // is returning an empty array because no events currently exist in the DB 
  // (likely caused by running the DROP TABLE SQL command).

  if (loading) {
    return (
      <div className="loading-spinner-container">
        <div className="spinner-large"></div>
        <p>Loading upcoming events...</p>
      </div>
    );
  }
  
  if (error) return <div className="feedback-error">Error: {error}</div>;

  return (
    <div>
      <div style={{ marginBottom: '32px' }}>
        {venue ? (
          <>
            <h1 style={{ marginBottom: '12px', fontSize: '2.5rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
              Events at {venue.venue_name}
            </h1>
            <p style={{ color: 'var(--subtle-text-color)', fontSize: '16px' }}>
              Upcoming concerts and events at this venue
            </p>
          </>
        ) : (
          // Corrected Header (if events.length is 0, this is the main home page)
          <>
            <h1 style={{ marginBottom: '12px', fontSize: '2.5rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
              Upcoming Events
            </h1>
            <p style={{ color: 'var(--subtle-text-color)', fontSize: '16px' }}>
              Discover amazing concerts and book your tickets today
            </p>
          </>
        )}
      </div>
      
      {events.length > 0 ? (
        <div className="events-grid">
          {events.map(event => (
            <div key={event.event_id} className="event-card">
              <div className="event-card-content">
                <div className="event-card-header">
                  <h2>{event.event_name}</h2>
                  <div className="event-date-badge">
                    {new Date(event.start_datetime).toLocaleDateString('en-US', { 
                      month: 'short', 
                      day: 'numeric' 
                    })}
                  </div>
                </div>
                <div className="event-card-meta">
                  <span className="event-meta-icon">📅</span>
                  <span>{new Date(event.start_datetime).toLocaleDateString('en-US', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                  })}</span>
                </div>
                <div className="event-card-meta">
                  <span className="event-meta-icon">🕐</span>
                  <span>{new Date(event.start_datetime).toLocaleTimeString('en-US', { 
                    hour: '2-digit', 
                    minute: '2-digit' 
                  })}</span>
                </div>
                {event.description && (
                  <p className="event-card-description">{event.description}</p>
                )}
                <Link to={`/events/${event.event_id}`} style={{ textDecoration: 'none', marginTop: 'auto' }}>
                  <button className="button button-primary" style={{ width: '100%', marginTop: '20px' }}>
                    View Details & Book Tickets
                  </button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card" style={{ textAlign: 'center', padding: '60px 32px' }}>
          <p style={{ fontSize: '18px', color: 'var(--subtle-text-color)' }}>
            No upcoming events found. Check back soon!
          </p>
        </div>
      )}
    </div>
  );
}