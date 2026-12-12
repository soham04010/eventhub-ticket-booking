import { NextFunction, Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import {
  EventService,
  PaginationQuery,
  SearchEventQuery,
} from '../services/event.service';
import { requireRouteParam } from '../validation/schemas';
import { toBodyRecord } from './controllerUtils';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  public list = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const result = this.eventService.listEvents(req.query as PaginationQuery);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public search = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const result = this.eventService.searchEvents(req.query as SearchEventQuery);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getById = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const event = this.eventService.getEventById(requireRouteParam(req.params.id));
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  public priceHistory = (
    req: Request,
    res: Response,
    next: NextFunction
  ): void => {
    try {
      const priceHistory = this.eventService.getPriceHistory(
        requireRouteParam(req.params.id)
      );
      res.status(200).json({ priceHistory });
    } catch (err) {
      next(err);
    }
  };

  public create = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const event = this.eventService.createEvent(toBodyRecord(req.body));
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  };

  public update = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    try {
      const event = this.eventService.updateEvent(
        requireRouteParam(req.params.id),
        toBodyRecord(req.body),
        req.user?.userId ?? null
      );
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  public remove = (req: Request, res: Response, next: NextFunction): void => {
    try {
      this.eventService.deleteEvent(requireRouteParam(req.params.id));
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (err) {
      next(err);
    }
  };
}
