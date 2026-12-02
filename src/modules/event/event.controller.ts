import type { NextFunction, Request, Response } from "express";
import { eventService } from "./event.service.js";

const createEvent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizerId = Number(req.user!.id);
    const data = await eventService.createEvent(organizerId, req.body);

    res.status(201).json({
      success: true,
      message: "Event created successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getAllEvents = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    const data = await eventService.getAllEvents(search);

    res.status(200).json({
      success: true,
      message: "Events retrieved successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getEventById = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const id = String(req.params.id);
    const data = await eventService.getEventById(id);

    res.status(200).json({
      success: true,
      message: "Event retrieved successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const updateEvent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = Number(req.user!.id);
    const id = String(req.params.id);
    const data = await eventService.updateEvent(id, userId, req.body);

    res.status(200).json({
      success: true,
      message: "Event updated successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const deleteEvent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = Number(req.user!.id);
    const id = String(req.params.id);
    const data = await eventService.deleteEvent(id, userId);

    res.status(200).json({
      success: true,
      message: "Event deleted successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const eventController = {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent,
};