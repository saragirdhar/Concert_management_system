// server.js
// This server integrates with the concert_management database and uses the following database objects:
//
// FUNCTIONS (from concert_management_real.sql):
//   - get_available_tickets(event_zone_id) - Used in GET /api/event_zones/:id/availability
//   - calc_total_price(event_zone_id, qty) - Used in GET /api/event_zones/:id/price/:qty
//
// STORED PROCEDURES (from concert_management_real.sql):
//   - make_booking(customer_id, event_zone_id, qty) - Used in POST /api/bookings
//   - event_revenue_report() - Used in GET /api/reports/revenue
//
// TRIGGERS (from concert_management_real.sql) - Automatically executed by the database:
//   - bi_booking_check_avail - Validates availability before INSERT on bookings
//   - ai_booking_reduce_avail - Reduces available_qty after INSERT on bookings
//   - ai_payment_mark_booking_paid - Updates booking status and creates transaction after INSERT on payments
//   - bu_booking_restore_avail - Restores available_qty when booking status changes to CANCELLED/REFUNDED
//
require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const db = require('./db');
const app = express();

app.use(bodyParser.json());
// Allow local frontend (change to '*' temporarily if required)
app.use(cors({ origin: 'http://localhost:5173' }));

// --- EVENTS & VENUES ---

// GET /api/events (MODIFIED: Added MIN/MAX Price for Home UI)
app.get('/api/events', async (req, res) => {
  try {
    const [rows] = await db.pool.query(
      `SELECT e.*, 
              MIN(ez.price) AS min_price,
              MAX(ez.price) AS max_price
       FROM events e
       LEFT JOIN event_zones ez ON e.event_id = ez.event_id
       GROUP BY e.event_id
       ORDER BY e.start_datetime`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'DB error', detail: err.message });
  }
});

// GET /api/events/:id
app.get('/api/events/:id', async (req, res) => {
  const id = req.params.id;
  try {
    const [[event]] = await db.pool.query('SELECT * FROM events WHERE event_id = ?', [id]);
    if (!event) return res.status(404).json({ error: 'Event not found' });
    res.json(event);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'DB error', detail: err.message });
  }
});

// GET /api/events/:id/zones  -> joins event_zones + zones
app.get('/api/events/:id/zones', async (req, res) => {
  const id = req.params.id;
  try {
    // First check if event exists
    const [[event]] = await db.pool.query('SELECT * FROM events WHERE event_id = ?', [id]);
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    let [rows] = await db.pool.query(
      `SELECT ez.event_zone_id, ez.event_id, ez.zone_id, ez.price, ez.available_qty, 
              z.zone_name, 
              COALESCE(z.base_capacity, ez.available_qty) as capacity
       FROM event_zones ez
       JOIN zones z ON ez.zone_id = z.zone_id
       WHERE ez.event_id = ?`, [id]
    );

    // If no zones exist, create default zones for this event
    if (rows.length === 0) {
      console.log(`No zones found for event ${id} at venue ${event.venue_id}, creating default zones...`);
      
      try {
        // Get venue zones or create default zones
        let [venueZones] = await db.pool.query(
          'SELECT zone_id, zone_name, base_capacity, base_price FROM zones WHERE venue_id = ?',
          [event.venue_id]
        );

        if (venueZones.length === 0) {
          console.log(`No zones exist for venue ${event.venue_id}, creating default zones...`);
          // Create default zones for the venue
          const defaultZones = [
            { name: 'VIP', capacity: 50, price: 150.00 },
            { name: 'Premium', capacity: 100, price: 100.00 },
            { name: 'Standard', capacity: 200, price: 75.00 },
            { name: 'Economy', capacity: 150, price: 50.00 }
          ];

          for (const zone of defaultZones) {
            try {
              const [result] = await db.pool.query(
                'INSERT INTO zones (venue_id, zone_name, base_capacity, base_price) VALUES (?, ?, ?, ?)',
                [event.venue_id, zone.name, zone.capacity, zone.price]
              );
              venueZones.push({
                zone_id: result.insertId,
                zone_name: zone.name,
                base_capacity: zone.capacity,
                base_price: zone.price
              });
              console.log(`Created zone: ${zone.name} (ID: ${result.insertId})`);
            } catch (zoneErr) {
              console.error(`Error creating zone ${zone.name}:`, zoneErr);
              throw zoneErr;
            }
          }
        } else {
          console.log(`Found ${venueZones.length} existing zones for venue ${event.venue_id}`);
        }

        // Create event_zones for each zone
        const createdEventZones = [];
        for (const zone of venueZones) {
          try {
            // Check if event_zone already exists (in case of race condition)
            const [existing] = await db.pool.query(
              'SELECT event_zone_id FROM event_zones WHERE event_id = ? AND zone_id = ?',
              [id, zone.zone_id]
            );
            
            if (existing.length === 0) {
              
              // --- START FIX: Logic to ensure tickets are available ---
              const capacity = zone.base_capacity || 0;
              let finalAvailableQty = 0;
              
              if (capacity > 0) {
                 // Randomize between 40% and 60% of capacity
                 const minPercent = 0.4;
                 const maxPercent = 0.6;
                 const randomPercent = minPercent + Math.random() * (maxPercent - minPercent);
                 
                 // Calculate available quantity
                 let availableQty = Math.floor(capacity * randomPercent);
                 
                 // Ensure a sensible floor (min 10 tickets) for booking, but not more than capacity
                 finalAvailableQty = Math.max(10, availableQty);
                 finalAvailableQty = Math.min(finalAvailableQty, capacity);
              } 
              // --- END FIX ---

              const [result] = await db.pool.query(
                'INSERT INTO event_zones (event_id, zone_id, price, available_qty) VALUES (?, ?, ?, ?)',
                [id, zone.zone_id, zone.base_price, finalAvailableQty]
              );
              createdEventZones.push(result.insertId);
              console.log(`Created event_zone for ${zone.zone_name} (ID: ${result.insertId}) - ${finalAvailableQty}/${zone.base_capacity} available`);
            } else {
              console.log(`Event zone already exists for ${zone.zone_name}`);
            }
          } catch (ezErr) {
            console.error(`Error creating event_zone for ${zone.zone_name}:`, ezErr);
            // Continue with other zones even if one fails
          }
        }

        // Fetch the newly created zones
        [rows] = await db.pool.query(
          `SELECT ez.event_zone_id, ez.event_id, ez.zone_id, ez.price, ez.available_qty, 
                  z.zone_name, 
                  COALESCE(z.base_capacity, ez.available_qty) as capacity
           FROM event_zones ez
           JOIN zones z ON ez.zone_id = z.zone_id
           WHERE ez.event_id = ?`, [id]
        );
        
        console.log(`Successfully created/fetched ${rows.length} zones for event ${id}`);
        
        if (rows.length === 0) {
          console.error('Warning: Zone creation completed but no zones were returned!');
          return res.status(500).json({ 
            error: 'Failed to create zones for this event. Please contact support.' 
          });
        }
      } catch (createErr) {
        console.error('Error creating zones:', createErr);
        // Try to fetch any zones that might have been created
        [rows] = await db.pool.query(
          `SELECT ez.event_zone_id, ez.event_id, ez.zone_id, ez.price, ez.available_qty, 
                  z.zone_name, 
                  COALESCE(z.base_capacity, ez.available_qty) as capacity
           FROM event_zones ez
           JOIN zones z ON ez.zone_id = z.zone_id
           WHERE ez.event_id = ?`, [id]
        );
        
        if (rows.length === 0) {
          return res.status(500).json({ 
            error: `Failed to create zones: ${createErr.message}. Please try again or contact support.` 
          });
        }
        // If we got some zones, return them even if creation had errors
        console.log(`Returning ${rows.length} zones despite creation errors`);
      }
    } else {
      console.log(`Found ${rows.length} existing zones for event ${id}`);
    }

    res.json(rows);
  } catch (err) {
    console.error('Zone fetch error:', err);
    console.error('Error stack:', err.stack);
    res.status(500).json({ 
      error: `Failed to fetch zones: ${err.message}. Please check the server logs.` 
    });
  }
});

// GET /api/venues
app.get('/api/venues', async (req, res) => {
  try {
    const [rows] = await db.pool.query(
      `SELECT v.*, 
              COUNT(DISTINCT e.event_id) as event_count,
              COUNT(DISTINCT z.zone_id) as zone_count
       FROM venues v
       LEFT JOIN events e ON v.venue_id = e.venue_id AND e.status = 'SCHEDULED'
       LEFT JOIN zones z ON v.venue_id = z.venue_id
       GROUP BY v.venue_id
       ORDER BY v.venue_name`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/venues/:id
app.get('/api/venues/:id', async (req, res) => {
  const id = req.params.id;
  try {
    const [[venue]] = await db.pool.query(
      `SELECT v.*, 
              COUNT(DISTINCT e.event_id) as event_count,
              COUNT(DISTINCT z.zone_id) as zone_count
       FROM venues v
       LEFT JOIN events e ON v.venue_id = e.venue_id
       LEFT JOIN zones z ON v.venue_id = z.venue_id
       WHERE v.venue_id = ?
       GROUP BY v.venue_id`, [id]
    );
    if (!venue) return res.status(404).json({ error: 'Venue not found' });
    res.json(venue);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/venues/:id/events
app.get('/api/venues/:id/events', async (req, res) => {
  const id = req.params.id;
  try {
    const [rows] = await db.pool.query('SELECT * FROM events WHERE venue_id = ? ORDER BY start_datetime', [id]);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// --- AVAILABILITY & PRICE FUNCTIONS ---
// Uses DB function get_available_tickets(event_zone_id)
app.get('/api/event_zones/:id/availability', async (req, res) => {
  const id = req.params.id;
  try {
    const [[r]] = await db.pool.query('SELECT get_available_tickets(?) AS available', [id]);
    res.json({ available: r.available });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Uses DB function calc_total_price(event_zone_id, qty)
app.get('/api/event_zones/:id/price/:qty', async (req, res) => {
  const id = req.params.id;
  const qty = Number(req.params.qty || 1);
  try {
    const [[r]] = await db.pool.query('SELECT calc_total_price(?, ?) AS total', [id, qty]);
    res.json({ total: r.total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// --- CUSTOMERS ---
app.post('/api/customers', async (req, res) => {
  const { first_name, last_name, email, phone, address } = req.body;
  try {
    const [result] = await db.pool.query('INSERT INTO customers (first_name,last_name,email,phone,address) VALUES (?,?,?,?,?)', [first_name,last_name,email,phone,address]);
    res.json({ customer_id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.sqlMessage || err.message });
  }
});

// GET customer by email
app.get('/api/customers/email/:email', async (req, res) => {
  const email = decodeURIComponent(req.params.email);
  try {
    const [[customer]] = await db.pool.query('SELECT * FROM customers WHERE email = ?', [email]);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    res.json(customer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// UPDATE customer
app.patch('/api/customers/:id', async (req, res) => {
  const customerId = req.params.id;
  const { phone, address } = req.body;
  try {
    const updates = [];
    const values = [];
    
    if (phone !== undefined) {
      updates.push('phone = ?');
      values.push(phone);
    }
    if (address !== undefined) {
      updates.push('address = ?');
      values.push(address);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }
    
    values.push(customerId);
    const [result] = await db.pool.query(
      `UPDATE customers SET ${updates.join(', ')} WHERE customer_id = ?`,
      values
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    const [[customer]] = await db.pool.query('SELECT * FROM customers WHERE customer_id = ?', [customerId]);
    res.json(customer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.sqlMessage || err.message });
  }
});

// --- BOOKINGS ---
// Creates booking by calling stored procedure make_booking(customer_id, event_zone_id, qty)
// The DB's stored procedure & triggers will do validations, signal errors (which come back as SQL errors)
app.post('/api/bookings', async (req, res) => {
  const { customer_id, event_zone_id, quantity } = req.body;
  
  // Validate input
  if (!customer_id || !event_zone_id || !quantity) {
    return res.status(400).json({ error: 'Missing required fields: customer_id, event_zone_id, quantity' });
  }
  
  try {
    // Call the stored procedure
    await db.pool.query('CALL make_booking(?, ?, ?)', [customer_id, event_zone_id, quantity]);
    
    // Get the booking_id of the newly created booking
    // The booking is created by the procedure, so we query for the most recent booking
    // for this customer and event_zone_id combination
    const [bookingRows] = await db.pool.query(
      `SELECT booking_id, customer_id, event_id, event_zone_id, quantity, total_price, 
              booking_time, status 
       FROM bookings 
       WHERE customer_id = ? AND event_zone_id = ? 
       ORDER BY booking_time DESC 
       LIMIT 1`,
      [customer_id, event_zone_id]
    );
    
    if (bookingRows.length === 0) {
      return res.status(500).json({ error: 'Booking created but could not retrieve booking details' });
    }
    
    const booking = bookingRows[0];
    
    res.json({
      message: 'Booking created successfully',
      booking_id: booking.booking_id,
      customer_id: booking.customer_id,
      event_id: booking.event_id,
      event_zone_id: booking.event_zone_id,
      quantity: booking.quantity,
      total_price: booking.total_price,
      booking_time: booking.booking_time,
      status: booking.status
    });
  } catch (err) {
    console.error('Booking error:', err);
    // If stored procedure uses SIGNAL with custom message, MySQL returns err.sqlMessage
    res.status(400).json({ error: err.sqlMessage || err.message });
  }
});

// GET booking by ID
app.get('/api/bookings/:id', async (req, res) => {
  const bookingId = req.params.id;
  try {
    const [rows] = await db.pool.query(
      `SELECT b.*, e.event_name, e.start_datetime, e.end_datetime, 
              v.venue_name, v.address as venue_address,
              z.zone_name, c.first_name, c.last_name, c.email, c.phone
       FROM bookings b
       JOIN event_zones ez ON b.event_zone_id = ez.event_zone_id
       JOIN events e ON ez.event_id = e.event_id
       JOIN zones z ON ez.zone_id = z.zone_id
       JOIN venues v ON e.venue_id = v.venue_id
       JOIN customers c ON b.customer_id = c.customer_id
       WHERE b.booking_id = ?`, [bookingId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// GET bookings for a customer (MODIFIED: Added e.start_datetime)
app.get('/api/bookings/customer/:customerId', async (req, res) => {
  const cid = req.params.customerId;
  try {
    const [rows] = await db.pool.query(
      `SELECT b.*, e.event_name, e.start_datetime, v.venue_name, z.zone_name
       FROM bookings b
       JOIN event_zones ez ON b.event_zone_id = ez.event_zone_id
       JOIN events e ON ez.event_id = e.event_id
       JOIN zones z ON ez.zone_id = z.zone_id
       JOIN venues v ON e.venue_id = v.venue_id
       WHERE b.customer_id = ? ORDER BY b.booking_time DESC`, [cid]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// UPDATE booking status (triggers bu_booking_restore_avail when status changes to CANCELLED/REFUNDED)
app.patch('/api/bookings/:id/status', async (req, res) => {
  const bookingId = req.params.id;
  const { status } = req.body;
  
  const validStatuses = ['PENDING', 'CONFIRMED', 'PAID', 'CANCELLED', 'REFUNDED'];
  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
  }
  
  try {
    // Update booking status - the trigger will automatically restore availability if status is CANCELLED or REFUNDED
    const [result] = await db.pool.query(
      'UPDATE bookings SET status = ? WHERE booking_id = ?',
      [status, bookingId]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    
    // Get updated booking
    const [[booking]] = await db.pool.query(
      'SELECT * FROM bookings WHERE booking_id = ?',
      [bookingId]
    );
    
    res.json({
      message: 'Booking status updated successfully',
      booking: booking
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.sqlMessage || err.message });
  }
});


// NEW CANCELLATION ENDPOINT: PATCH /api/bookings/:id/cancel
app.patch('/api/bookings/:id/cancel', async (req, res) => {
  const bookingId = req.params.id;
  const { reason } = req.body; // Reason from the client
  
  if (!reason) {
    return res.status(400).json({ error: 'Cancellation reason is required.' });
  }
  
  try {
    // 1. Get current booking info to determine refund status
    const [[booking]] = await db.pool.query(
      'SELECT status, total_price FROM bookings WHERE booking_id = ?',
      [bookingId]
    );

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    
    // Only allow cancellation if status is PENDING, CONFIRMED, or PAID (not already CANCELLED/REFUNDED)
    if (['CANCELLED', 'REFUNDED'].includes(booking.status)) {
        return res.status(400).json({ error: `Booking is already ${booking.status.toLowerCase()}.` });
    }
    
    // Determine new status and refund status
    const newStatus = booking.status === 'PAID' ? 'REFUNDED' : 'CANCELLED';
    const refundRequired = booking.status === 'PAID';
    
    // 2. Update booking status and store the reason 
    const [result] = await db.pool.query(
      // NOTE: This relies on the 'cancellation_reason' column existing!
      'UPDATE bookings SET status = ?, cancellation_reason = ? WHERE booking_id = ?',
      [newStatus, reason, bookingId]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Booking not found after update attempt.' });
    }
    
    // 3. (SIMULATED) Process Refund
    let refundMessage = 'No refund required (payment not made or processed).';
    if (refundRequired) {
        // In a real app, this would call a payment gateway API
        console.log(`[REFUND] Processing $${booking.total_price} refund for Booking ID ${bookingId}`);
        refundMessage = `Refund of $${booking.total_price} initiated to bank account.`;
    }
    
    // Send success response
    res.json({
      message: `Booking ${bookingId} successfully cancelled.`,
      booking_id: bookingId,
      status: newStatus,
      refund_status: refundMessage,
    });
  } catch (err) {
    console.error('Cancellation error:', err);
    // Send explicit error response to unblock the frontend's promise chain.
    res.status(500).json({ 
      error: `Cancellation failed due to server error: ${err.sqlMessage || err.message}` 
    });
  }
});


// --- PAYMENTS ---
app.post('/api/payments', async (req, res) => {
  const { booking_id, payer_name, amount, payment_method = 'CARD', status = 'SUCCESS', external_reference = null } = req.body;
  try {
    const [result] = await db.pool.query('INSERT INTO payments (booking_id,payer_name,amount,payment_method,status,external_reference) VALUES (?,?,?,?,?,?)',
      [booking_id, payer_name, amount, payment_method, status, external_reference]);
    res.json({ payment_id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.sqlMessage || err.message });
  }
});

// --- ADMIN REPORTS --- (calls stored procedure event_revenue_report())
app.get('/api/reports/revenue', async (req, res) => {
  try {
    const [rows] = await db.pool.query('CALL event_revenue_report()');
    res.json(rows[0] || rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// --- ADMIN ANALYTICS ENDPOINT ---
// Fetches system-wide total revenue (from PAID bookings) and other general stats
app.get('/api/reports/analytics', async (req, res) => {
    try {
        // 1. Total Revenue (from PAID bookings only)
        const [[totalRevenueResult]] = await db.pool.query(
            "SELECT COALESCE(SUM(total_price), 0) AS total_revenue FROM bookings WHERE status = 'PAID'"
        );

        // 2. Total Bookings (Count)
        const [[totalBookingsResult]] = await db.pool.query(
            "SELECT COUNT(booking_id) AS total_bookings FROM bookings"
        );
        
        // 3. Total Events (Count)
        const [[totalEventsResult]] = await db.pool.query(
            "SELECT COUNT(event_id) AS total_events FROM events"
        );
        
        // 4. Basic Transaction Log (Simulated 'changes made')
        const [recentPayments] = await db.pool.query(
            `SELECT p.payment_id, b.booking_id, p.amount, p.payment_method, p.payment_time 
             FROM payments p
             JOIN bookings b ON p.booking_id = b.booking_id
             ORDER BY p.payment_time DESC LIMIT 5`
        );


        res.json({
            totalRevenue: parseFloat(totalRevenueResult.total_revenue),
            totalBookings: totalBookingsResult.total_bookings,
            totalEvents: totalEventsResult.total_events,
            recentActivity: recentPayments
        });

    } catch (err) {
        console.error('Analytics fetch error:', err);
        res.status(500).json({ error: err.message });
    }
});

// Health
app.get('/api/ping', (req, res) => res.json({ ok: true }));

// Test endpoint to check zones for an event
app.get('/api/events/:id/zones/debug', async (req, res) => {
  const id = req.params.id;
  try {
    const [[event]] = await db.pool.query('SELECT * FROM events WHERE event_id = ?', [id]);
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }
    
    const [zones] = await db.pool.query('SELECT * FROM zones WHERE venue_id = ?', [event.venue_id]);
    const [eventZones] = await db.pool.query('SELECT * FROM event_zones WHERE event_id = ?', [id]);
    
    res.json({
      event: event,
      venue_id: event.venue_id,
      zones_count: zones.length,
      zones: zones,
      event_zones_count: eventZones.length,
      event_zones: eventZones
    });
  } catch (err) {
    res.status(500).json({ error: err.message, stack: err.stack });
  }
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log('Backend listening on', port));