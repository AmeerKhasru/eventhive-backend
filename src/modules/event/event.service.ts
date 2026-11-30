import { pool } from "../../config/db";
import type { ICreateEventPayload } from "./event.interface";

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
  const parsed = new Date(String(value));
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

export const eventService = {
  createEvent,
  getAllEvents,
  getEventById,
};