import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/booking.controller';

export function createTicketRouter(
  bookingController: BookingController,
  authenticate: RequestHandler,
  requireAdmin: RequestHandler
): Router {
  const router = Router();

  router.use(authenticate, requireAdmin);

  router.get('/:code', bookingController.verifyTicket);
  router.post('/:code/check-in', bookingController.checkInTicket);

  return router;
}
