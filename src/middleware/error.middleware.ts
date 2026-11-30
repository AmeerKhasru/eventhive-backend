import type { ErrorRequestHandler } from "express";

const errorHandler: ErrorRequestHandler = async (err, req, res, next) => {
  const customErr = err as {
    statusCode?: number;
    status?: number;
    message?: string;
  };

  if (customErr?.statusCode === 400 || customErr?.status === 400) {
    res.status(400).json({
      success: false,
      message: customErr.message || "Validation failed",
    });
    return;
  }

  if (customErr?.statusCode === 401 || customErr?.status === 401) {
    res.status(401).json({
      success: false,
      message: "Invalid email or password",
    });
    return;
  }
  if (customErr?.statusCode === 403 || customErr?.status === 403) {
    res.status(403).json({
      success: false,
      message: "Forbidden access",
    });
    return;
  }
  if (customErr?.statusCode === 409 || customErr?.status === 409) {
    res.status(409).json({
      success: false,
      message: "Email already registered",
    });
    return;
  }

  res.status(500).json({
    success: false,
    message: "Internal Server Error",
  });
};

export { errorHandler };