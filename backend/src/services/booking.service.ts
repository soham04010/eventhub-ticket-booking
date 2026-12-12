import crypto from 'crypto';
import { ForbiddenError, NotFoundError } from '../errors/AppError';
import { Clock, IBookingRepository } from '../ports';
import {
  BookingEntity,
  BookingWithEvent,
  EventEntity,
  TicketVerificationResult,
} from '../types';
import {
  parseExpectedPrice,
  parseSeatAddition,
  parseTicketCount,
} from '../validation/schemas';

export class BookingService {
  constructor(
    private readonly bookingRepo: IBookingRepository,
    private readonly clock: Clock = () => new Date()
  ) {}

  public bookTickets(params: {
    userId: string;
    eventId: string;
    tickets: unknown;
    expectedPrice?: unknown;
  }): { booking: BookingEntity; event: EventEntity } {
    const ticketCount = parseTicketCount(params.tickets);
    const expectedPrice = parseExpectedPrice(params.expectedPrice);
    const now = this.clock();
    return this.bookingRepo.createBookingAtomic({
      bookingId: crypto.randomUUID(),
      userId: params.userId,
      eventId: params.eventId,
      tickets: ticketCount,
      expectedPrice,
      nowIso: now.toISOString(),
      nowMs: now.getTime(),
    });
  }

  public addSeats(params: { eventId: string; seats: unknown }): EventEntity {
    const seatCount = parseSeatAddition(params.seats);
    return this.bookingRepo.addSeatsAtomic(
      params.eventId,
      seatCount,
      this.clock().toISOString()
    );
  }

  public getUserBookings(userId: string): BookingWithEvent[] {
    return this.bookingRepo.findByUserId(userId);
  }

  public getBookingById(bookingId: string, userId: string): BookingWithEvent {
    const booking = this.bookingRepo.findById(bookingId);
    if (!booking) {
      throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND', {
        bookingId,
      });
    }
    if (booking.userId !== userId) {
      throw new ForbiddenError(
        'Only the booking owner can view this ticket',
        'BOOKING_FORBIDDEN',
        { bookingId }
      );
    }
    return booking;
  }

  public verifyTicket(ticketCode: string): TicketVerificationResult {
    const result = this.bookingRepo.findByTicketCode(ticketCode);
    if (!result) {
      throw new NotFoundError('Ticket not found', 'TICKET_NOT_FOUND', {
        ticketCode: ticketCode.trim().toUpperCase(),
      });
    }
    return result;
  }

  public checkInTicket(ticketCode: string): TicketVerificationResult {
    return this.bookingRepo.checkInByTicketCodeAtomic(
      ticketCode,
      this.clock().toISOString()
    );
  }

  public cancelBooking(params: {
    bookingId: string;
    userId: string;
  }): { booking: BookingEntity; event: EventEntity } {
    const now = this.clock();
    return this.bookingRepo.cancelBookingAtomic({
      bookingId: params.bookingId,
      userId: params.userId,
      nowIso: now.toISOString(),
      nowMs: now.getTime(),
    });
  }
}
