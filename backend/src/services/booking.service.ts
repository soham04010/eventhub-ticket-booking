import crypto from 'crypto';
import { Clock, IBookingRepository } from '../ports';
import { BookingEntity, BookingWithEvent, EventEntity } from '../types';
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
