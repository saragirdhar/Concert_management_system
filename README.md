Concert Management — Full project (backend + frontend)
=====================================================

Files:
- backend/      : Express backend (calls your stored procedures & triggers)
- frontend/     : Vite + React frontend (simple UI)
- concert_management_real.sql : Your SQL schema with triggers/functions/procedures (copied)

Quick start (assumes Node.js and MySQL are installed)

1) Create the database and run your SQL file:
   - Start MySQL server
   - From terminal:
     mysql -u root -p
     CREATE DATABASE concert_management;
     USE concert_management;
     SOURCE concert_management_real.sql;

   (If MySQL is remote, update .env with host/user/password.)

2) Start backend:
   cd backend
   npm install
   # create .env from .env.example and set DB credentials
   # e.g. DB_HOST=127.0.0.1, DB_USER=root, DB_PASS=yourpass, DB_NAME=concert_management, PORT=4000
   node server.js
   # Backend will listen at http://localhost:4000

3) Start frontend:
   cd frontend
   npm install
   npm run dev
   # Open http://localhost:5173

Notes:
- The backend calls stored procedure `make_booking(customer_id, event_zone_id, quantity)` and `event_revenue_report()`.
- The frontend is a demo that calls /api/events, /api/events/:id/zones, /api/customers, /api/bookings and /api/payments.
- If your SQL uses different names for procedures or tables, adjust server.js accordingly.

Troubleshooting:
- If events list is empty: ensure the SQL inserted sample events into the events table.
- If CALL make_booking fails: check the stored procedure logic and MySQL user privileges.
- If CORS issues: ensure backend CORS allows http://localhost:5173 or adjust to '*'.

ZIP location: /mnt/data/concert_management_full.zip
