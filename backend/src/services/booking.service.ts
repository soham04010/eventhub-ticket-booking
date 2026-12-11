import crypto from 'crypto';
import { BookingRepository } from '../repositories/booking.repository';
import { BookingEntity, BookingWithEvent, Clock, EventEntity } from '../types';
import { requireWholeNumber } from '../utils/validation';

export class BookingService {
  constructor(
    private readonly bookingRepo: BookingRepository,
    private readonly clock: Clock = () => new Date()
  ) {}

  public bookTickets(params: {
    userId: string;
    eventId: string;
    tickets: unknown;
  }): { booking: BookingEntity; event: EventEntity } {
    const ticketCount = requireWholeNumber(params.tickets, 'Tickets', 1);
    const now = this.clock();
    return this.bookingRepo.createBookingAtomic({
      bookingId: crypto.randomUUID(),
      userId: params.userId,
      eventId: params.eventId,
      tickets: ticketCount,
      nowIso: now.toISOString(),
      nowMs: now.getTime(),
    });
  }

  public addSeats(params: { eventId: string; seats: unknown }): EventEntity {
    const seatCount = requireWholeNumber(params.seats, 'Seats', 1);
    return this.bookingRepo.addSeatsAtomic(
      params.eventId,
      seatCount,
      this.clock().toISOString()
    );
  }

  public getUserBookings(userId: string): BookingWithEvent[] {
    return this.bookingRepo.findByUserId(userId);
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
