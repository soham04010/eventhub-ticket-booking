import { NextFunction, Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { AuthService } from '../services/auth.service';
import { requireAuthenticatedUser, toBodyRecord } from './controllerUtils';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  public register = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.authService.register(toBodyRecord(req.body));
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  };

  public login = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.authService.login(toBodyRecord(req.body));
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public me = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    try {
      const { userId } = requireAuthenticatedUser(req);
      const user = this.authService.getProfile(userId);
      res.status(200).json({ user });
    } catch (err) {
      next(err);
    }
  };

  public createAdmin = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const user = await this.authService.createAdmin(toBodyRecord(req.body));
      res.status(201).json({ user });
    } catch (err) {
      next(err);
    }
  };
}
