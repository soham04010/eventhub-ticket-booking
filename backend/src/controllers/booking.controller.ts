import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { BookingService } from '../services/booking.service';
import { requireRouteParam } from '../validation/schemas';
import { requireAuthenticatedUser, toBodyRecord } from './controllerUtils';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  public book = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    try {
      const { userId } = requireAuthenticatedUser(req);
      const body = toBodyRecord(req.body);
      const result = this.bookingService.bookTickets({
        userId,
        eventId: requireRouteParam(req.params.id),
        tickets: body.tickets,
        expectedPrice: body.expectedPrice,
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
      const body = toBodyRecord(req.body);
      const event = this.bookingService.addSeats({
        eventId: requireRouteParam(req.params.id),
        seats: body.seats,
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
      const { userId } = requireAuthenticatedUser(req);
      const bookings = this.bookingService.getUserBookings(userId);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  };

  public getById = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    try {
      const { userId } = requireAuthenticatedUser(req);
      const booking = this.bookingService.getBookingById(
        requireRouteParam(req.params.id),
        userId
      );
      res.status(200).json({ booking });
    } catch (err) {
      next(err);
    }
  };

  public verifyTicket = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    try {
      const ticket = this.bookingService.verifyTicket(
        requireRouteParam(req.params.code, 'code')
      );
      res.status(200).json({ ticket });
    } catch (err) {
      next(err);
    }
  };

  public checkInTicket = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    try {
      const ticket = this.bookingService.checkInTicket(
        requireRouteParam(req.params.code, 'code')
      );
      res.status(200).json({ ticket });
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
      const { userId } = requireAuthenticatedUser(req);
      const result = this.bookingService.cancelBooking({
        bookingId: requireRouteParam(req.params.id),
        userId,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
