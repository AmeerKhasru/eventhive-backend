# EventHive Backend API

A RESTful event management and ticket booking backend built with **Node.js**, **Express**, **TypeScript**, native **`pg` Pool**, and **PostgreSQL**. It features JWT authentication, role-based access control (`attendee` and `organizer`), transactional seat locking, seat adjustment on event updates, and booking cancellation with seat restoration.

**Live URL:** `https://vercel.com/muhammad-amir-khasrus-projects/eventhive-backend`

---

## Features

* **Authentication & RBAC:** User registration and login with JWT tokens and role checks (`attendee`, `organizer`).
* **Event Management:** Create, list (with `?search=`), fetch by ID, dynamically update, and safely delete events.
* **Seat & Booking Integrity:**
  * Atomic ticket booking using database transactions and row locks (`BEGIN`, `FOR UPDATE`, `COMMIT`, `ROLLBACK`).
  * Prevents organizers from booking their own events and blocks bookings on past events.
  * Recalculates `available_seats` when `total_seats` is updated and prevents reducing seats below confirmed tickets sold.
  * Prevents deleting events that have `confirmed` bookings (while cascading `cancelled` bookings).
  * Supports booking cancellation with `409 Conflict` for already-cancelled bookings, `400 Bad Request` for past events, and automatic `available_seats` restoration.

---

## Tech Stack

* **Runtime:** Node.js
* **Framework:** Express
* **Language:** TypeScript
* **Database:** PostgreSQL (via `pg` connection pool)
* **Authentication:** JSON Web Tokens (`jsonwebtoken`)
* **Bundler & Deployment:** `tsup`, Vercel (`vercel.json`)

---

## Project Structure

```text
src/
├── config/
│   ├── db.ts
│   └── initDb.ts
├── middleware/
│   └── auth.middleware.ts
├── modules/
│   ├── auth/
│   ├── event/
│   └── booking/
├── app.ts
└── server.ts
tsup.config.ts
vercel.json
package.json
```

---

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the project root:

```env
PORT=5000
DATABASE_URL=your_postgresql_connection_string
JWT_SECRET=your_jwt_secret
```

### 3. Run & Build

```bash
npm run dev      # Start development server
npm run build    # Bundle TypeScript with tsup into dist/
npm start        # Run built production bundle
```

---

## API Endpoints

### Auth
* `POST /api/v1/auth/register` — Register a new user (`attendee` or `organizer`)
* `POST /api/v1/auth/login` — Authenticate and receive a JWT token

### Events
* `GET /api/v1/events` — Retrieve all events (supports `?search=` query)
* `GET /api/v1/events/:id` — Retrieve a single event with organizer details
* `POST /api/v1/events` — Create a new event (`organizer` only)
* `PATCH /api/v1/events/:id` — Update event fields (`organizer` owner only)
* `DELETE /api/v1/events/:id` — Delete an event (`organizer` owner only, if no `confirmed` bookings exist)

### Bookings
* `POST /api/v1/bookings` — Book tickets (`event_id`, `tickets_booked`) for an upcoming event
* `GET /api/v1/bookings` — Retrieve the authenticated user's bookings (newest first) with nested `event` details
* `PATCH /api/v1/bookings/:id/cancel` — Cancel a user's booking and restore `available_seats`

---

## Deployment (Vercel)

1. Build the project so `dist/server.js` is up to date:
   ```bash
   npm run build
   ```
2. Set `DATABASE_URL` and `JWT_SECRET` in your Vercel project's **Environment Variables**.
3. Deploy using the Vercel CLI:
   ```bash
   vercel login
   vercel --prod
   ```

**Live Deployment:** `https://your-project-name.vercel.app`
