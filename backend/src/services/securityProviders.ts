import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { IPasswordHasher, ITokenService } from '../ports';
import { AuthPayload } from '../types';

export class BcryptPasswordHasher implements IPasswordHasher {
  constructor(private readonly saltRounds = 10) {}

  public hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, this.saltRounds);
  }

  public compare(plain: string, hashed: string): Promise<boolean> {
    return bcrypt.compare(plain, hashed);
  }
}

export class JwtTokenService implements ITokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: jwt.SignOptions['expiresIn'] = '24h'
  ) {}

  public sign(payload: AuthPayload): string {
    return jwt.sign(payload, this.secret, { expiresIn: this.expiresIn });
  }

  public verify(token: string): AuthPayload {
    return jwt.verify(token, this.secret) as AuthPayload;
  }
}
