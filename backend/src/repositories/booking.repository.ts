import Database from 'better-sqlite3';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../errors/AppError';
import {
  BookingEntity,
  BookingStatus,
  BookingWithEvent,
  EventEntity,
} from '../types';
import { EventRepository } from './event.repository';

interface BookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  total_price: number;
  booked_at: string;
  status: BookingStatus;
}

interface BookingJoinRow extends BookingRow {
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: string;
  event_date_time: string;
  event_ticket_price: number;
  event_seats_available: number;
}

export class BookingRepository {
  constructor(
    private readonly db: Database.Database,
    private readonly eventRepo: EventRepository
  ) {}

  private mapRow(row: BookingRow): BookingEntity {
    return {
      id: row.id,
      userId: row.user_id,
      eventId: row.event_id,
      tickets: row.tickets,
      totalPrice: row.total_price,
      bookedAt: row.booked_at,
      status: row.status,
    };
  }

  public findByUserId(userId: string): BookingWithEvent[] {
    const rows = this.db
      .prepare(
        `SELECT
          b.id, b.user_id, b.event_id, b.tickets, b.total_price, b.booked_at, b.status,
          e.event_code, e.name AS event_name, e.venue AS event_venue,
          e.category AS event_category, e.date_time AS event_date_time,
          e.ticket_price AS event_ticket_price, e.seats_available AS event_seats_available
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ?
         ORDER BY b.booked_at DESC`
      )
      .all(userId) as BookingJoinRow[];

    return rows.map((row) => ({
      ...this.mapRow(row),
      event: {
        id: row.event_id,
        eventCode: row.event_code,
        name: row.event_name,
        venue: row.event_venue,
        category: row.event_category,
        dateTime: row.event_date_time,
        ticketPrice: row.event_ticket_price,
        seatsAvailable: row.event_seats_available,
      },
    }));
  }

  private requireExistingEvent(eventId: string): EventEntity {
    const event = this.eventRepo.findById(eventId);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    return event;
  }

  private assertEventUpcoming(event: EventEntity, errorMessage: string): void {
    if (new Date(event.dateTime).getTime() <= Date.now()) {
      throw new BadRequestError(errorMessage);
    }
  }

  public createBookingAtomic(params: {
    bookingId: string;
    userId: string;
    eventId: string;
    tickets: number;
    nowIso: string;
  }): { booking: BookingEntity; event: EventEntity } {
    const tx = this.db.transaction(() => {
      const event = this.requireExistingEvent(params.eventId);
      this.assertEventUpcoming(
        event,
        'Cannot book tickets for an event that has already started or passed'
      );

      if (params.tickets > event.seatsAvailable) {
        throw new BadRequestError(
          `Only ${event.seatsAvailable} seat(s) available for this event`
        );
      }

      const updateResult = this.db
        .prepare(
          `UPDATE events
           SET seats_available = seats_available - ?, updated_at = ?
           WHERE id = ? AND seats_available >= ?`
        )
        .run(params.tickets, params.nowIso, params.eventId, params.tickets);

      if (updateResult.changes === 0) {
        throw new BadRequestError('Insufficient seats available');
      }

      const totalPrice = Number((event.ticketPrice * params.tickets).toFixed(2));
      const booking: BookingEntity = {
        id: params.bookingId,
        userId: params.userId,
        eventId: params.eventId,
        tickets: params.tickets,
        totalPrice,
        bookedAt: params.nowIso,
        status: 'confirmed',
      };

      this.db
        .prepare(
          `INSERT INTO bookings (id, user_id, event_id, tickets, total_price, booked_at, status)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          booking.id,
          booking.userId,
          booking.eventId,
          booking.tickets,
          booking.totalPrice,
          booking.bookedAt,
          booking.status
        );

      const updatedEvent = this.eventRepo.findById(params.eventId)!;
      return { booking, event: updatedEvent };
    });

    return tx();
  }

  public cancelBookingAtomic(params: {
    bookingId: string;
    userId: string;
    nowIso: string;
  }): { booking: BookingEntity; event: EventEntity } {
    const tx = this.db.transaction(() => {
      const row = this.db
        .prepare('SELECT * FROM bookings WHERE id = ?')
        .get(params.bookingId) as BookingRow | undefined;

      if (!row) {
        throw new NotFoundError('Booking not found');
      }

      if (row.user_id !== params.userId) {
        throw new ForbiddenError('Only the user who made this booking can cancel it');
      }

      if (row.status === 'cancelled') {
        throw new BadRequestError('Booking is already cancelled');
      }

      const event = this.requireExistingEvent(row.event_id);
      this.assertEventUpcoming(
        event,
        'Cannot cancel a booking after the event has already started'
      );

      this.db
        .prepare('UPDATE bookings SET status = ? WHERE id = ?')
        .run('cancelled', row.id);

      this.db
        .prepare(
          `UPDATE events
           SET seats_available = seats_available + ?, updated_at = ?
           WHERE id = ?`
        )
        .run(row.tickets, params.nowIso, row.event_id);

      const updatedBooking: BookingEntity = {
        ...this.mapRow(row),
        status: 'cancelled',
      };
      const updatedEvent = this.eventRepo.findById(row.event_id)!;

      return { booking: updatedBooking, event: updatedEvent };
    });

    return tx();
  }

  public addSeatsAtomic(eventId: string, seats: number, nowIso: string): EventEntity {
    const tx = this.db.transaction(() => {
      this.requireExistingEvent(eventId);

      this.db
        .prepare(
          `UPDATE events
           SET seats_available = seats_available + ?, updated_at = ?
           WHERE id = ?`
        )
        .run(seats, nowIso, eventId);

      return this.requireExistingEvent(eventId);
    });

    return tx();
  }
}
