import { pool } from "../../config/db.js";
import type {
  ICreateEventPayload,
  IUpdateEventPayload,
} from "./event.interface.js";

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

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const isPositiveInt = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value > 0;

const isNonNegativeNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

const parseDate = (value: unknown) => {
  if (typeof value !== "string" && !(value instanceof Date)) {
    throw createHttpError(400, "Invalid event date");
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw createHttpError(400, "Invalid event date");
  }
  return parsed;
};

const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

const createEvent = async (
  organizerId: number,
  payload: ICreateEventPayload
) => {
  const { title, description, category, date, location, total_seats, price } =
    payload;

  if (
    !isNonEmptyString(title) ||
    !isNonEmptyString(description) ||
    !isNonEmptyString(category) ||
    !isNonEmptyString(location) ||
    !date ||
    !isPositiveInt(total_seats) ||
    !isNonNegativeNumber(price)
  ) {
    throw createHttpError(400, "Validation failed");
  }

  const parsedDate = parseDate(date);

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
      title.trim(),
      description.trim(),
      category.trim(),
      parsedDate.toISOString(),
      location.trim(),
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
    const keyword = `%${escapeLike(search.trim())}%`;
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
    `SELECT * FROM events ORDER BY created_at DESC`
  );
  return result.rows;
};

const getEventById = async (idParam: string) => {
  const id = parseEventId(idParam);

  const result = await pool.query(
    `
    SELECT
      e.*,
      CASE
        WHEN u.id IS NULL THEN NULL
        ELSE json_build_object('id', u.id, 'name', u.name, 'email', u.email)
      END AS organizer
    FROM events e
    LEFT JOIN users u ON u.id = e.organizer_id
    WHERE e.id = $1
    `,
    [id]
  );

  if (result.rows.length === 0) {
    throw createHttpError(404, "Event not found");
  }

  return result.rows[0];
};

const updateEvent = async (
  idParam: string,
  userId: number,
  payload: IUpdateEventPayload
) => {
  const eventId = parseEventId(idParam);

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw createHttpError(400, "Validation failed");
  }

  const allowedKeys: (keyof IUpdateEventPayload)[] = [
    "title",
    "description",
    "category",
    "date",
    "location",
    "total_seats",
    "price",
  ];

  const providedEntries = allowedKeys.filter(
    (key) => payload[key] !== undefined
  );

  if (providedEntries.length === 0) {
    throw createHttpError(400, "At least one updatable field is required");
  }

  const updates: { column: string; value: unknown }[] = [];

  for (const key of providedEntries) {
    const rawValue = payload[key];

    if (
      key === "title" ||
      key === "description" ||
      key === "category" ||
      key === "location"
    ) {
      if (!isNonEmptyString(rawValue)) {
        throw createHttpError(400, `Invalid ${key}`);
      }
      updates.push({ column: key, value: rawValue.trim() });
    } else if (key === "date") {
      const parsedDate = parseDate(rawValue);
      updates.push({ column: "date", value: parsedDate.toISOString() });
    } else if (key === "total_seats") {
      if (!isPositiveInt(rawValue)) {
        throw createHttpError(400, "Invalid total_seats");
      }
      updates.push({ column: "total_seats", value: rawValue });
    } else if (key === "price") {
      if (!isNonNegativeNumber(rawValue)) {
        throw createHttpError(400, "Invalid price");
      }
      updates.push({ column: "price", value: rawValue });
    }
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const existingResult = await client.query(
      `SELECT * FROM events WHERE id = $1 FOR UPDATE`,
      [eventId]
    );

    if (existingResult.rows.length === 0) {
      throw createHttpError(404, "Event not found");
    }

    const existingEvent = existingResult.rows[0];

    if (Number(existingEvent.organizer_id) !== Number(userId)) {
      throw createHttpError(403, "Forbidden access");
    }

    if (payload.total_seats !== undefined) {
      const soldResult = await client.query(
        `
        SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
        FROM bookings
        WHERE event_id = $1 AND status = 'confirmed'
        `,
        [eventId]
      );

      const sold = Number(soldResult.rows[0]?.sold ?? 0);
      const newAvailableSeats = payload.total_seats - sold;

      if (newAvailableSeats < 0) {
        throw createHttpError(
          400,
          "total_seats cannot be less than confirmed tickets already sold"
        );
      }

      updates.push({ column: "available_seats", value: newAvailableSeats });
    }

    updates.push({ column: "updated_at", value: new Date().toISOString() });

    const values: unknown[] = [];
    const setClauses = updates.map((item, index) => {
      values.push(item.value);
      return `${item.column} = $${index + 1}`;
    });

    values.push(eventId);
    const idPlaceholder = `$${values.length}`;

    const updateResult = await client.query(
      `
      UPDATE events
      SET ${setClauses.join(", ")}
      WHERE id = ${idPlaceholder}
      RETURNING *
      `,
      values
    );

    await client.query("COMMIT");
    return updateResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const deleteEvent = async (idParam: string, userId: number) => {
  const eventId = parseEventId(idParam);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const existingResult = await client.query(
      `SELECT * FROM events WHERE id = $1 FOR UPDATE`,
      [eventId]
    );

    if (existingResult.rows.length === 0) {
      throw createHttpError(404, "Event not found");
    }

    const existingEvent = existingResult.rows[0];

    if (Number(existingEvent.organizer_id) !== Number(userId)) {
      throw createHttpError(403, "Forbidden access");
    }

    const confirmedBookingResult = await client.query(
      `
      SELECT 1
      FROM bookings
      WHERE event_id = $1 AND status = 'confirmed'
      LIMIT 1
      `,
      [eventId]
    );

    if (confirmedBookingResult.rows.length > 0) {
      throw createHttpError(
        400,
        "Cannot delete event with confirmed bookings"
      );
    }

    await client.query(`DELETE FROM events WHERE id = $1`, [eventId]);

    await client.query("COMMIT");
    return null;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const eventService = {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent,
};