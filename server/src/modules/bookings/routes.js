import { Router } from 'express';
import { requireAuth, requireRole } from '../../shared/middleware/auth.js';
import * as service from './service.js';

export const bookingsRouter = Router();

// Сетка слотов - проекция броней, поэтому живёт здесь, а не в rooms
bookingsRouter.get('/rooms/:id/slots', requireAuth, async (req, res) => {
  res.json(await service.getSlots(Number(req.params.id), req.query.date, req.user));
});

bookingsRouter.post('/bookings', requireAuth, async (req, res) => {
  res.status(201).json(await service.create(req.user, req.body));
});

bookingsRouter.get('/bookings/my', requireAuth, async (req, res) => {
  res.json(await service.listMy(req.user, req.query.status));
});

bookingsRouter.post('/bookings/:id/cancel', requireAuth, async (req, res) => {
  res.json(await service.cancel(req.user, Number(req.params.id)));
});

bookingsRouter.get('/bookings', requireAuth, requireRole('admin'), async (req, res) => {
  res.json(await service.listAll(req.query));
});