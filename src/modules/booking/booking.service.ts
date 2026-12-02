import { pool } from "../../config/db.js";
import type { ICreateBookingPayload } from "./booking.interface.js";

const createHttpError = (statusCode: number, message: string) => {
  const error = new Error(message) as Error & { statusCode: number };
  error.statusCode = statusCode;
  return error;
};

const parseId = (idParam: string, label = "id") => {
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) {
    throw createHttpError(400, `Invalid ${label}`);
  }
  return id;
};

const isPositiveInt = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value > 0;

const hasEventPassed = (eventDate: string | Date) => {
  const parsed = new Date(eventDate);
  return parsed.getTime() <= Date.now();
};

const createBooking = async (
  userId: number,
  payload: ICreateBookingPayload
) => {
  const { event_id, tickets_booked } = payload;

  if (!isPositiveInt(event_id) || !isPositiveInt(tickets_booked)) {
    throw createHttpError(400, "Validation failed");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const eventResult = await client.query(
      `SELECT * FROM events WHERE id = $1 FOR UPDATE`,
      [event_id]
    );

    if (eventResult.rows.length === 0) {
      throw createHttpError(404, "Event not found");
    }

    const event = eventResult.rows[0];

    if (Number(event.organizer_id) === Number(userId)) {
      throw createHttpError(403, "Organizers cannot book their own events");
    }

    if (hasEventPassed(event.date)) {
      throw createHttpError(400, "Event date has already passed");
    }

    if (Number(event.available_seats) < tickets_booked) {
      throw createHttpError(400, "Insufficient available seats");
    }

    const totalPrice = (Number(event.price) * tickets_booked).toFixed(2);

    await client.query(
      `
      UPDATE events
      SET available_seats = available_seats - $1, updated_at = NOW()
      WHERE id = $2
      `,
      [tickets_booked, event_id]
    );

    const bookingResult = await client.query(
      `
      INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
      VALUES ($1, $2, $3, $4, 'confirmed')
      RETURNING *
      `,
      [event_id, userId, tickets_booked, totalPrice]
    );

    await client.query("COMMIT");
    return bookingResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const getUserBookings = async (userId: number) => {
  const result = await pool.query(
    `
    SELECT
      b.id,
      json_build_object(
        'id', e.id,
        'title', e.title,
        'date', e.date,
        'location', e.location
      ) AS event,
      b.tickets_booked,
      b.total_price,
      b.status,
      b.created_at
    FROM bookings b
    JOIN events e ON e.id = b.event_id
    WHERE b.attendee_id = $1
    ORDER BY b.created_at DESC
    `,
    [userId]
  );

  return result.rows;
};

const cancelBooking = async (bookingIdParam: string, userId: number) => {
  const bookingId = parseId(bookingIdParam, "booking id");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const bookingResult = await client.query(
      `
      SELECT
        b.*,
        e.date AS event_date
      FROM bookings b
      JOIN events e ON e.id = b.event_id
      WHERE b.id = $1
      FOR UPDATE OF b
      `,
      [bookingId]
    );

    if (bookingResult.rows.length === 0) {
      throw createHttpError(404, "Booking not found");
    }

    const booking = bookingResult.rows[0];

    if (Number(booking.attendee_id) !== Number(userId)) {
      throw createHttpError(403, "Forbidden access");
    }

    if (booking.status === "cancelled") {
      throw createHttpError(409, "Booking is already cancelled");
    }

    if (hasEventPassed(booking.event_date)) {
      throw createHttpError(
        400,
        "Booking cannot be cancelled after the event has passed"
      );
    }

    await client.query(
      `
      UPDATE events
      SET available_seats = available_seats + $1, updated_at = NOW()
      WHERE id = $2
      `,
      [Number(booking.tickets_booked), Number(booking.event_id)]
    );

    const updatedBookingResult = await client.query(
      `
      UPDATE bookings
      SET status = 'cancelled', updated_at = NOW()
      WHERE id = $1
      RETURNING
        id,
        event_id,
        attendee_id,
        tickets_booked,
        total_price,
        status,
        created_at,
        updated_at
      `,
      [bookingId]
    );

    await client.query("COMMIT");
    return updatedBookingResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const bookingService = {
  createBooking,
  getUserBookings,
  cancelBooking,
};