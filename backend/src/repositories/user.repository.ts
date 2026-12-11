import Database from 'better-sqlite3';
import { IUserRepository } from '../ports';
import { PublicUser, User, UserRole } from '../types';

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

export class UserRepository implements IUserRepository {
  constructor(private readonly db: Database.Database) {}

  private mapRow(row: UserRow): User {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.password_hash,
      role: row.role,
      createdAt: row.created_at,
    };
  }

  public toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    };
  }

  public findByEmail(email: string): User | null {
    const row = this.db
      .prepare('SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = ?')
      .get(email.trim().toLowerCase()) as UserRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  public findById(id: string): User | null {
    const row = this.db
      .prepare('SELECT id, name, email, password_hash, role, created_at FROM users WHERE id = ?')
      .get(id) as UserRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  public create(user: User): User {
    this.db
      .prepare(
        `INSERT INTO users (id, name, email, password_hash, role, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        user.id,
        user.name,
        user.email.trim().toLowerCase(),
        user.passwordHash,
        user.role,
        user.createdAt
      );
    return user;
  }
}
