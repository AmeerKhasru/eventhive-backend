import { pool } from "../../config/db";
import type {
  ICreateEventPayload,
  IUpdateEventPayload,
} from "./event.interface";

const createHttpError = (statusCode: number, message: string) => {
  const error = new Error(message) as Error & { statusCode: number };
  error.statusCode = statusCode;
  return error;
};

const parseEventId = (idParam: string) => {
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) {
    throw createHttpError(400, "Invalid event id");
  }
  return id;
};

const createEvent = async (
  organizerId: number,
  payload: ICreateEventPayload
) => {
  const { title, description, category, date, location, total_seats, price } =
    payload;

  if (
    !title ||
    !description ||
    !category ||
    !date ||
    !location ||
    typeof total_seats !== "number" ||
    total_seats <= 0 ||
    typeof price !== "number" ||
    price < 0
  ) {
    throw createHttpError(400, "Validation failed");
  }

  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) {
    throw createHttpError(400, "Invalid event date");
  }

  const result = await pool.query(
    `
    INSERT INTO events (
      title,
      description,
      category,
      date,
      location,
      total_seats,
      available_seats,
      price,
      organizer_id
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING *
    `,
    [
      title,
      description,
      category,
      parsedDate.toISOString(),
      location,
      total_seats,
      total_seats,
      price,
      organizerId,
    ]
  );

  return result.rows[0];
};

const getAllEvents = async (search?: string) => {
  if (search && search.trim()) {
    const keyword = `%${search.trim()}%`;
    const result = await pool.query(
      `
      SELECT *
      FROM events
      WHERE title ILIKE $1 OR description ILIKE $1
      ORDER BY created_at DESC
      `,
      [keyword]
    );
    return result.rows;
  }

  const result = await pool.query(
    `
    SELECT *
    FROM events
    ORDER BY created_at DESC
    `
  );

  return result.rows;
};

const getEventById = async (idParam: string) => {
  const id = parseEventId(idParam);

  const eventResult = await pool.query(
    `
    SELECT *
    FROM events
    WHERE id = $1
    `,
    [id]
  );

  if (eventResult.rows.length === 0) {
    throw createHttpError(404, "Event not found");
  }

  const event = eventResult.rows[0];

  const organizerResult = await pool.query(
    `
    SELECT id, name, email
    FROM users
    WHERE id = $1
    `,
    [event.organizer_id]
  );

  return {
    ...event,
    organizer: organizerResult.rows[0] || null,
  };
};

const updateEvent = async (
  idParam: string,
  userId: number,
  payload: IUpdateEventPayload
) => {
  const id = parseEventId(idParam);

  const existingResult = await pool.query(
    `
    SELECT *
    FROM events
    WHERE id = $1
    `,
    [id]
  );

  if (existingResult.rows.length === 0) {
    throw createHttpError(404, "Event not found");
  }

  const existingEvent = existingResult.rows[0];

  if (existingEvent.organizer_id !== userId) {
    throw createHttpError(403, "Forbidden access");
  }

  const allowedFields: Array<keyof IUpdateEventPayload> = [
    "title",
    "description",
    "category",
    "date",
    "location",
    "total_seats",
    "price",
  ];

  const updates: string[] = [];
  const values: unknown[] = [];
  let paramIndex = 1;

  for (const field of allowedFields) {
    if (payload[field] !== undefined) {
      if (field === "date") {
        const parsedDate = new Date(String(payload.date));
        if (Number.isNaN(parsedDate.getTime())) {
          throw createHttpError(400, "Invalid event date");
        }
        updates.push(`date = $${paramIndex++}`);
        values.push(parsedDate.toISOString());
        continue;
      }

      if (field === "total_seats") {
        if (typeof payload.total_seats !== "number" || payload.total_seats <= 0) {
          throw createHttpError(400, "Validation failed");
        }

        const bookedResult = await pool.query(
          `
          SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
          FROM bookings
          WHERE event_id = $1 AND status = 'confirmed'
          `,
          [id]
        );

        const soldTickets: number = bookedResult.rows[0]?.sold ?? 0;
        const newAvailableSeats = payload.total_seats - soldTickets;

        if (newAvailableSeats < 0) {
          throw createHttpError(
            400,
            "total_seats cannot be less than confirmed tickets sold"
          );
        }

        updates.push(`total_seats = $${paramIndex++}`);
        values.push(payload.total_seats);

        updates.push(`available_seats = $${paramIndex++}`);
        values.push(newAvailableSeats);
        continue;
      }

      if (field === "price") {
        if (typeof payload.price !== "number" || payload.price < 0) {
          throw createHttpError(400, "Validation failed");
        }
      }

      updates.push(`${field} = $${paramIndex++}`);
      values.push(payload[field]);
    }
  }

  if (updates.length === 0) {
    throw createHttpError(400, "At least one updatable field is required");
  }

  updates.push(`updated_at = NOW()`);
  values.push(id);

  const updatedResult = await pool.query(
    `
    UPDATE events
    SET ${updates.join(", ")}
    WHERE id = $${paramIndex}
    RETURNING *
    `,
    values
  );

  return updatedResult.rows[0];
};

const deleteEvent = async (idParam: string, userId: number) => {
  const id = parseEventId(idParam);

  const existingResult = await pool.query(
    `
    SELECT *
    FROM events
    WHERE id = $1
    `,
    [id]
  );

  if (existingResult.rows.length === 0) {
    throw createHttpError(404, "Event not found");
  }

  const existingEvent = existingResult.rows[0];

  if (existingEvent.organizer_id !== userId) {
    throw createHttpError(403, "Forbidden access");
  }

  const confirmedBookingsResult = await pool.query(
    `
    SELECT id
    FROM bookings
    WHERE event_id = $1 AND status = 'confirmed'
    LIMIT 1
    `,
    [id]
  );

  if (confirmedBookingsResult.rows.length > 0) {
    throw createHttpError(
      400,
      "Cannot delete event with confirmed bookings"
    );
  }

  await pool.query(
    `
    DELETE FROM events
    WHERE id = $1
    `,
    [id]
  );

  return null;
};

export const eventService = {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent,
};