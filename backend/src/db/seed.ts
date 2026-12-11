import bcrypt from 'bcryptjs';
import Database from 'better-sqlite3';
import crypto from 'crypto';
import { getEnvConfig } from '../config/env';
import { createDatabase } from './database';

function futureDaysIso(days: number, hour = 19): string {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString();
}

export function seedDatabase(db: Database.Database): void {
  const userCount = (
    db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number }
  ).count;

  if (userCount === 0) {
    const now = new Date().toISOString();
    const insertUser = db.prepare(
      `INSERT INTO users (id, name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    insertUser.run(
      crypto.randomUUID(),
      'EventPulse Admin',
      'admin@eventpulse.com',
      bcrypt.hashSync('Admin123!', 10),
      'ADMIN',
      now
    );

    insertUser.run(
      crypto.randomUUID(),
      'Alex Rivera',
      'alex@eventpulse.com',
      bcrypt.hashSync('User123!', 10),
      'USER',
      now
    );
  }

  const eventCount = (
    db.prepare('SELECT COUNT(*) AS count FROM events').get() as { count: number }
  ).count;

  if (eventCount === 0) {
    const now = new Date().toISOString();
    const insertEvent = db.prepare(
      `INSERT INTO events (
        id, event_code, name, venue, category, date_time,
        ticket_price, seats_available, description, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const sampleEvents = [
      {
        eventCode: 'CON-2027-01',
        name: 'Midnight Synthwave Live',
        venue: 'Skyline Amphitheatre',
        category: 'concert',
        dateTime: futureDaysIso(7, 20),
        ticketPrice: 65,
        seatsAvailable: 140,
        description: 'An immersive electronic music and laser light experience under the open sky.',
      },
      {
        eventCode: 'CNF-2027-02',
        name: 'Global Systems & AI Summit',
        venue: 'Metro Convention Hall B',
        category: 'conference',
        dateTime: futureDaysIso(14, 9),
        ticketPrice: 185,
        seatsAvailable: 220,
        description: 'Full-day engineering conference featuring distributed architecture and applied AI talks.',
      },
      {
        eventCode: 'SPT-2027-03',
        name: 'Premier League Exhibition Derby',
        venue: 'National Olympic Arena',
        category: 'sports',
        dateTime: futureDaysIso(21, 17),
        ticketPrice: 95,
        seatsAvailable: 45,
        description: 'High-stakes evening derby match with fan zones and hospitality lounges.',
      },
      {
        eventCode: 'THT-2027-04',
        name: 'The Glass Symphony: Modern Stage',
        venue: 'Royal Grand Playhouse',
        category: 'theatre',
        dateTime: futureDaysIso(28, 19),
        ticketPrice: 78,
        seatsAvailable: 64,
        description: 'Award-winning contemporary drama accompanied by a live chamber quartet.',
      },
      {
        eventCode: 'CON-2027-05',
        name: 'Acoustic Horizon Unplugged',
        venue: 'Harborfront Pavilion',
        category: 'concert',
        dateTime: futureDaysIso(10, 18),
        ticketPrice: 45,
        seatsAvailable: 0,
        description: 'Intimate acoustic evening — currently sold out.',
      },
      {
        eventCode: 'CNF-2027-06',
        name: 'Design Craft & Frontend Forum',
        venue: 'Foundry Innovation Hub',
        category: 'conference',
        dateTime: futureDaysIso(35, 10),
        ticketPrice: 120,
        seatsAvailable: 90,
        description: 'Hands-on workshops on accessible UI engineering, motion design, and performance.',
      },
    ];

    for (const evt of sampleEvents) {
      insertEvent.run(
        crypto.randomUUID(),
        evt.eventCode,
        evt.name,
        evt.venue,
        evt.category,
        evt.dateTime,
        evt.ticketPrice,
        evt.seatsAvailable,
        evt.description,
        now,
        now
      );
    }
  }
}

if (require.main === module) {
  const config = getEnvConfig();
  const db = createDatabase(config.databasePath);
  seedDatabase(db);
  db.close();
  console.log(`Seeded database at ${config.databasePath}`);
}
