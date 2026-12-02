import { pool } from "../../config/db.js";
import { jwtHelpers } from "../../utils/jwtHelpers.js";
import { passwordHelpers } from "../../utils/passwordHelpers.js";
import type { IUser } from "./auth.interface.js";

const createHttpError = (statusCode: number, message: string) => {
  const error = new Error(message) as Error & { statusCode: number };
  error.statusCode = statusCode;
  return error;
};

const register = async (payLoad: IUser) => {
  const { name, email, role, password } = payLoad;

  if (!name || !email || !password) {
    throw createHttpError(400, "Validation failed");
  }

  const existingUser = await pool.query(
    "SELECT id FROM users WHERE LOWER(email) = LOWER($1)",
    [email]
  );

  if (existingUser.rows.length > 0) {
    throw createHttpError(409, "Email already registered");
  }

  const hashedPassword = await passwordHelpers.hashPassword(password);

  const result = await pool.query(
    `
    INSERT INTO users (name, email, password, role)
    VALUES ($1, $2, $3, $4)
    RETURNING id, name, email, role, created_at, updated_at
    `,
    [name, email, hashedPassword, role || "attendee"]
  );

  return result.rows[0];
};

const login = async (email: string, password: string) => {
  if (!email || !password) {
    throw createHttpError(400, "Validation failed");
  }

  const isUserExist = await pool.query(
    "SELECT * FROM users WHERE email = $1",
    [email]
  );
  const user = isUserExist.rows[0];

  const isPasswordMatch = user
    ? await passwordHelpers.compareHash(password, user.password)
    : false;

  if (!user || !isPasswordMatch) {
    throw createHttpError(401, "Invalid email or password");
  }

  const token = jwtHelpers.generateToken({
    id: user.id,
    role: user.role,
  });

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
};

export const authService = {
  register,
  login,
};