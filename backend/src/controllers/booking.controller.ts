import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { BookingService } from '../services/booking.service';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  public book = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    try {
      const result = this.bookingService.bookTickets({
        userId: req.user!.userId,
        eventId: String(req.params.id),
        tickets: req.body?.tickets,
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  };

  public addSeats = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    try {
      const event = this.bookingService.addSeats({
        eventId: String(req.params.id),
        seats: req.body?.seats,
      });
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  public myBookings = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    try {
      const bookings = this.bookingService.getUserBookings(req.user!.userId);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  };

  public cancel = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    try {
      const result = this.bookingService.cancelBooking({
        bookingId: String(req.params.id),
        userId: req.user!.userId,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
