import { NextFunction, Request, Response } from 'express';
import { EventService, SearchEventQuery } from '../services/event.service';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  public list = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const includePast = req.query.includePast === 'true';
      const events = this.eventService.listEvents(includePast);
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  };

  public search = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const events = this.eventService.searchEvents(req.query as SearchEventQuery);
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  };

  public getById = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const event = this.eventService.getEventById(String(req.params.id));
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  public create = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const event = this.eventService.createEvent(req.body ?? {});
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  };

  public update = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const event = this.eventService.updateEvent(String(req.params.id), req.body ?? {});
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  public remove = (req: Request, res: Response, next: NextFunction): void => {
    try {
      this.eventService.deleteEvent(String(req.params.id));
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (err) {
      next(err);
    }
  };
}
