import { RequestHandler, Router } from 'express';
import { AuthController } from '../controllers/auth.controller';

export function createAuthRouter(
  controller: AuthController,
  authenticate: RequestHandler,
  requireAdmin: RequestHandler
): Router {
  const router = Router();

  router.post('/register', controller.register);
  router.post('/login', controller.login);
  router.get('/me', authenticate, controller.me);
  router.post('/admins', authenticate, requireAdmin, controller.createAdmin);

  return router;
}
