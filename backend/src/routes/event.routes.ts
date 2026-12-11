import { RequestHandler, Router } from 'express';
import { EventController } from '../controllers/event.controller';

export function createEventRouter(
  controller: EventController,
  authenticate: RequestHandler,
  requireAdmin: RequestHandler
): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/', controller.list);
  router.get('/search', controller.search);
  router.get('/:id', controller.getById);
  router.post('/', requireAdmin, controller.create);
  router.put('/:id', requireAdmin, controller.update);
  router.delete('/:id', requireAdmin, controller.remove);

  return router;
}
