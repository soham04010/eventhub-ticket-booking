import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/booking.controller';

export function createBookingRouter(
  controller: BookingController,
  authenticate: RequestHandler
): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/me', controller.myBookings);
  router.post('/:id/cancel', controller.cancel);

  return router;
}
