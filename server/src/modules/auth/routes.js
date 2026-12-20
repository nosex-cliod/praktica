import { Router } from 'express';
import { requireAuth } from '../../shared/middleware/auth.js';
import * as service from './service.js';

export const authRouter = Router();

// routes = только HTTP: разобрать запрос, вызвать service, отдать статус.
// Express 5 сам ловит ошибки из async-функций и несёт их в errorHandler.

authRouter.post('/register', async (req, res) => {
  res.status(201).json(await service.register(req.body));
});

authRouter.post('/login', async (req, res) => {
  res.json(await service.login(req.body));
});

authRouter.get('/me', requireAuth, async (req, res) => {
  res.json(await service.me(req.user.id));
});