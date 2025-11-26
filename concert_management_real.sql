CREATE DATABASE IF NOT EXISTS concert_management;
USE concert_management;

-- Reset state and drop objects safely
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS transactions;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS bookings;
DROP TABLE IF EXISTS tickets;
DROP TABLE IF EXISTS event_zones;
DROP TABLE IF EXISTS event_vendors;
DROP TABLE IF EXISTS event_artists;
DROP TABLE IF EXISTS vendor_equipment;
DROP TABLE IF EXISTS equipment;
DROP TABLE IF EXISTS feedback;
DROP TABLE IF EXISTS staff;
DROP TABLE IF EXISTS organizers;
DROP TABLE IF EXISTS events;
DROP TABLE IF EXISTS zones;
DROP TABLE IF EXISTS venues;
DROP TABLE IF EXISTS vendors;
DROP TABLE IF EXISTS artists;
DROP TABLE IF EXISTS customers;
SET FOREIGN_KEY_CHECKS = 1;

-- =====================================================
-- TABLE CREATION
-- =====================================================
CREATE TABLE customers (
  customer_id INT AUTO_INCREMENT PRIMARY KEY,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100),
  email VARCHAR(255) UNIQUE,
  phone VARCHAR(30),
  address VARCHAR(500),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE artists (
  artist_id INT AUTO_INCREMENT PRIMARY KEY,
  artist_name VARCHAR(255) NOT NULL,
  genre VARCHAR(100),
  contact_email VARCHAR(255),
  contact_phone VARCHAR(30),
  bio TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE vendors (
  vendor_id INT AUTO_INCREMENT PRIMARY KEY,
  vendor_name VARCHAR(255) NOT NULL,
  contact_name VARCHAR(200),
  email VARCHAR(255),
  phone VARCHAR(30),
  address VARCHAR(500),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE venues (
  venue_id INT AUTO_INCREMENT PRIMARY KEY,
  venue_name VARCHAR(255) NOT NULL,
  address VARCHAR(500),
  city VARCHAR(100),
  state VARCHAR(100),
  postal_code VARCHAR(20),
  country VARCHAR(100),
  capacity INT,
  contact_email VARCHAR(255),
  contact_phone VARCHAR(30),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE organizers (
  organizer_id INT AUTO_INCREMENT PRIMARY KEY,
  organizer_name VARCHAR(255) NOT NULL,
  contact_name VARCHAR(200),
  email VARCHAR(255),
  phone VARCHAR(30),
  address VARCHAR(500),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE zones (
  zone_id INT AUTO_INCREMENT PRIMARY KEY,
  venue_id INT NOT NULL,
  zone_name VARCHAR(100) NOT NULL,
  description VARCHAR(500),
  base_capacity INT DEFAULT 0,
  base_price DECIMAL(10,2) DEFAULT 0.00,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_zones_venue FOREIGN KEY (venue_id) REFERENCES venues(venue_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE events (
  event_id INT AUTO_INCREMENT PRIMARY KEY,
  event_name VARCHAR(255) NOT NULL,
  description TEXT,
  organizer_id INT NULL,
  venue_id INT NOT NULL,
  start_datetime DATETIME NOT NULL,
  end_datetime DATETIME NOT NULL,
  timezone VARCHAR(50) DEFAULT 'UTC',
  status ENUM('SCHEDULED','CANCELLED','POSTPONED','COMPLETED') DEFAULT 'SCHEDULED',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_events_venue FOREIGN KEY (venue_id) REFERENCES venues(venue_id) ON DELETE RESTRICT,
  CONSTRAINT fk_events_organizer FOREIGN KEY (organizer_id) REFERENCES organizers(organizer_id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE event_zones (
  event_zone_id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  zone_id INT NOT NULL,
  available_qty INT NOT NULL DEFAULT 0,
  price DECIMAL(10,2) NOT NULL,
  notes VARCHAR(500),
  CONSTRAINT fk_ez_event FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE CASCADE,
  CONSTRAINT fk_ez_zone FOREIGN KEY (zone_id) REFERENCES zones(zone_id) ON DELETE CASCADE,
  UNIQUE KEY uq_event_zone (event_id, zone_id)
) ENGINE=InnoDB;

CREATE TABLE tickets (
  ticket_id INT AUTO_INCREMENT PRIMARY KEY,
  event_zone_id INT NOT NULL,
  ticket_code VARCHAR(100) UNIQUE,
  seat_info VARCHAR(100) DEFAULT NULL,
  price DECIMAL(10,2) NOT NULL,
  issue_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  status ENUM('AVAILABLE','RESERVED','SOLD','CANCELLED') DEFAULT 'AVAILABLE',
  CONSTRAINT fk_ticket_event_zone FOREIGN KEY (event_zone_id) REFERENCES event_zones(event_zone_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- FIXED: Added cancellation_reason column
CREATE TABLE bookings (
  booking_id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  event_id INT NOT NULL,
  event_zone_id INT NOT NULL,
  quantity INT NOT NULL,
  booking_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  total_price DECIMAL(12,2) DEFAULT NULL,
  status ENUM('PENDING','CONFIRMED','PAID','CANCELLED','REFUNDED') DEFAULT 'PENDING',
  notes VARCHAR(500),
  cancellation_reason VARCHAR(255) NULL, -- ADDED CANCELLATION REASON COLUMN
  CONSTRAINT fk_booking_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE CASCADE,
  CONSTRAINT fk_booking_event FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE CASCADE,
  CONSTRAINT fk_booking_event_zone FOREIGN KEY (event_zone_id) REFERENCES event_zones(event_zone_id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE payments (
  payment_id INT AUTO_INCREMENT PRIMARY KEY,
  booking_id INT NOT NULL,
  payer_name VARCHAR(255),
  amount DECIMAL(12,2) NOT NULL,
  payment_method ENUM('CARD','UPI','NETBANKING','CASH','WALLET') DEFAULT 'CARD',
  payment_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  status ENUM('INITIATED','SUCCESS','FAILED','REFUNDED') DEFAULT 'INITIATED',
  external_reference VARCHAR(255),
  CONSTRAINT fk_payment_booking FOREIGN KEY (booking_id) REFERENCES bookings(booking_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE transactions (
  transaction_id INT AUTO_INCREMENT PRIMARY KEY,
  payment_id INT NOT NULL,
  transaction_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  amount DECIMAL(12,2) NOT NULL,
  status ENUM('SUCCESS','FAILED','PENDING','REFUNDED') DEFAULT 'PENDING',
  provider_reference VARCHAR(255),
  CONSTRAINT fk_tx_payment FOREIGN KEY (payment_id) REFERENCES payments(payment_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE equipment (
  equipment_id INT AUTO_INCREMENT PRIMARY KEY,
  equipment_name VARCHAR(255) NOT NULL,
  description VARCHAR(500),
  total_quantity INT DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE vendor_equipment (
  vendor_equipment_id INT AUTO_INCREMENT PRIMARY KEY,
  vendor_id INT NOT NULL,
  equipment_id INT NOT NULL,
  quantity INT DEFAULT 0,
  rental_price_per_day DECIMAL(10,2) DEFAULT 0.00,
  CONSTRAINT fk_ve_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(vendor_id) ON DELETE CASCADE,
  CONSTRAINT fk_ve_equipment FOREIGN KEY (equipment_id) REFERENCES equipment(equipment_id) ON DELETE CASCADE,
  UNIQUE KEY uq_vendor_equipment (vendor_id, equipment_id)
) ENGINE=InnoDB;

CREATE TABLE event_artists (
  event_artist_id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  artist_id INT NOT NULL,
  performance_order INT DEFAULT NULL,
  fee DECIMAL(12,2) DEFAULT 0.00,
  stage VARCHAR(100),
  notes VARCHAR(500),
  CONSTRAINT fk_ea_event FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE CASCADE,
  CONSTRAINT fk_ea_artist FOREIGN KEY (artist_id) REFERENCES artists(artist_id) ON DELETE CASCADE,
  UNIQUE KEY uq_event_artist (event_id, artist_id)
) ENGINE=InnoDB;

CREATE TABLE event_vendors (
  event_vendor_id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  vendor_id INT NOT NULL,
  service_provided VARCHAR(255),
  contracted_amount DECIMAL(12,2) DEFAULT 0.00,
  notes VARCHAR(500),
  CONSTRAINT fk_ev_event FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE CASCADE,
  CONSTRAINT fk_ev_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(vendor_id) ON DELETE CASCADE,
  UNIQUE KEY uq_event_vendor (event_id, vendor_id)
) ENGINE=InnoDB;

CREATE TABLE staff (
  staff_id INT AUTO_INCREMENT PRIMARY KEY,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100),
  role VARCHAR(100),
  email VARCHAR(255),
  phone VARCHAR(30),
  venue_id INT,
  supervisor_id INT NULL,
  hired_on DATE,
  active TINYINT(1) DEFAULT 1,
  CONSTRAINT fk_staff_venue FOREIGN KEY (venue_id) REFERENCES venues(venue_id) ON DELETE SET NULL,
  CONSTRAINT fk_staff_supervisor FOREIGN KEY (supervisor_id) REFERENCES staff(staff_id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE feedback (
  feedback_id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  event_id INT NOT NULL,
  rating TINYINT UNSIGNED,
  comments TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_feedback_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE CASCADE,
  CONSTRAINT fk_feedback_event FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE INDEX idx_event_date ON events (start_datetime);
CREATE INDEX idx_booking_customer ON bookings (customer_id);
CREATE INDEX idx_booking_event ON bookings (event_id);
CREATE INDEX idx_eventzone_event ON event_zones (event_id);
CREATE INDEX idx_ticket_eventzone ON tickets (event_zone_id);

-- =====================================================
-- SEED DATA: RESTORING EVENTS AND VENUES
-- =====================================================
INSERT INTO venues (venue_name, address, city, capacity, contact_email) VALUES
('Stadium Arena', '123 Main St', 'Cityville', 20000, 'arena@example.com'),
('Grand Theatre', '456 Oak Ave', 'Cityville', 5000, 'theatre@example.com');

INSERT INTO organizers (organizer_name, email) VALUES
('Live Nation Concerts', 'live@example.com'),
('Local Music Promoters', 'local@example.com');

INSERT INTO events (event_name, description, organizer_id, venue_id, start_datetime, end_datetime, status) VALUES
('Future Bass Festival', 'An intense night of electronic music and light shows.', 1, 1, '2025-08-07 19:00:00', '2025-08-08 02:00:00', 'SCHEDULED'),
('Summer Music Fest', 'Multi-genre outdoor music festival.', 1, 2, '2025-10-07 15:00:00', '2025-10-07 23:00:00', 'SCHEDULED'),
('The Rock Legends Tour', 'A spectacular evening of classic rock music.', 2, 1, '2025-11-14 20:00:00', '2025-11-15 00:00:00', 'SCHEDULED'),
('Classical Orchestra Gala', 'Featuring the works of the world''s finest composers.', 2, 2, '2026-05-07 18:30:00', '2026-05-07 21:30:00', 'SCHEDULED');

INSERT INTO zones (venue_id, zone_name, base_capacity, base_price) VALUES
(1, 'Floor GA', 10000, 120.00),
(1, 'Upper Deck', 10000, 60.00),
(2, 'Orchestra Pit', 1000, 150.00),
(2, 'Balcony', 4000, 80.00);

-- =====================================================
-- FUNCTION AND PROCEDURE DEFINITIONS (CLEANED)
-- =====================================================
DELIMITER $$
CREATE TRIGGER bi_booking_check_avail
BEFORE INSERT ON bookings
FOR EACH ROW
BEGIN
  DECLARE avail INT DEFAULT NULL;
  DECLARE p DECIMAL(10,2) DEFAULT NULL;
  
  SELECT available_qty, price INTO avail, p 
  FROM event_zones 
  WHERE event_zone_id = NEW.event_zone_id 
  FOR UPDATE;
  
  IF avail IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Event zone not found.';
  END IF;
  
  IF NEW.quantity IS NULL OR NEW.quantity <= 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Booking quantity must be > 0.';
  END IF;
  
  IF avail < NEW.quantity THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Not enough tickets available in the selected zone.';
  END IF;
  
  IF NEW.total_price IS NULL OR NEW.total_price = 0 THEN
    SET NEW.total_price = COALESCE(p, 0.00) * NEW.quantity;
  END IF;
END$$

CREATE TRIGGER ai_booking_reduce_avail
AFTER INSERT ON bookings
FOR EACH ROW
BEGIN
  UPDATE event_zones SET available_qty = GREATEST(0, available_qty - NEW.quantity) WHERE event_zone_id = NEW.event_zone_id;
END$$

CREATE TRIGGER ai_payment_mark_booking_paid
AFTER INSERT ON payments
FOR EACH ROW
BEGIN
  IF NEW.status = 'SUCCESS' THEN
    UPDATE bookings SET status = 'PAID' WHERE booking_id = NEW.booking_id;
    INSERT INTO transactions(payment_id, amount, status, provider_reference) 
    VALUES (NEW.payment_id, NEW.amount, 'SUCCESS', NEW.external_reference);
  ELSE
    INSERT INTO transactions(payment_id, amount, status, provider_reference) 
    VALUES (NEW.payment_id, NEW.amount, NEW.status, NEW.external_reference);
  END IF;
END$$

CREATE TRIGGER bu_booking_restore_avail
BEFORE UPDATE ON bookings
FOR EACH ROW
BEGIN
  IF (OLD.status <> NEW.status) THEN
    IF (NEW.status IN ('CANCELLED','REFUNDED')) THEN
      UPDATE event_zones SET available_qty = available_qty + OLD.quantity 
      WHERE event_zone_id = OLD.event_zone_id;
    END IF;
  END IF;
END$$
DELIMITER ;

-- =====================================================
-- 🧩 FUNCTION 1: Calculate total price of a booking
-- =====================================================
DELIMITER $$
CREATE FUNCTION calc_total_price(
    p_event_zone_id INT,
    p_quantity INT
)
RETURNS DECIMAL(12,2)
DETERMINISTIC
BEGIN
    DECLARE v_price DECIMAL(10,2);
    DECLARE v_total DECIMAL(12,2);

    SELECT price INTO v_price
    FROM event_zones
    WHERE event_zone_id = p_event_zone_id;

    SET v_total = v_price * p_quantity;
    RETURN v_total;
END$$
DELIMITER ;

-- =====================================================
-- 🧩 FUNCTION 2: Get available tickets for an event zone
-- =====================================================
DELIMITER $$
CREATE FUNCTION get_available_tickets(
    p_event_zone_id INT
)
RETURNS INT
DETERMINISTIC
BEGIN
    DECLARE v_available INT;

    SELECT available_qty INTO v_available
    FROM event_zones
    WHERE event_zone_id = p_event_zone_id;

    RETURN v_available;
END$$
DELIMITER ;

-- =====================================================
-- ⚙️ PROCEDURE 1: Make a new booking
-- =====================================================
DELIMITER $$
CREATE PROCEDURE make_booking (
    IN p_customer_id INT,
    IN p_event_zone_id INT,
    IN p_quantity INT
)
BEGIN
    DECLARE v_total DECIMAL(12,2);
    DECLARE v_event_id INT;

    SELECT event_id INTO v_event_id
    FROM event_zones
    WHERE event_zone_id = p_event_zone_id;

    SET v_total = calc_total_price(p_event_zone_id, p_quantity);

    INSERT INTO bookings (customer_id, event_id, event_zone_id, quantity, total_price)
    VALUES (p_customer_id, v_event_id, p_event_zone_id, p_quantity, v_total);

    SELECT 'Booking created successfully!' AS message;
END$$
DELIMITER ;

-- =====================================================
-- ⚙️ PROCEDURE 2: Generate Event Revenue Report
-- =====================================================
DELIMITER $$
CREATE PROCEDURE event_revenue_report ()
BEGIN
    SELECT
        e.event_name,
        v.venue_name,
        SUM(p.amount) AS total_revenue,
        COUNT(DISTINCT b.booking_id) AS total_bookings,
        MAX(e.start_datetime) AS event_date
    FROM events e
    JOIN venues v ON e.venue_id = v.venue_id
    JOIN bookings b ON e.event_id = b.event_id
    JOIN payments p ON b.booking_id = p.booking_id
    WHERE p.status = 'SUCCESS'
    GROUP BY e.event_name, v.venue_name
    ORDER BY total_revenue DESC;
END$$
DELIMITER ;