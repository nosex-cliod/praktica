import { Router } from 'express';
import { requireAuth, requireRole } from '../../shared/middleware/auth.js';
import { uploadRoomPhoto } from '../../shared/middleware/upload.js';
import * as service from './service.js';

export const roomsRouter = Router();

roomsRouter.get('/', requireAuth, async (req, res) => {
  res.json(await service.list(req.query)); // день 5: фильтры q/capacity/floor
});

roomsRouter.get('/:id', requireAuth, async (req, res) => {
  res.json(await service.getById(Number(req.params.id)));
});

roomsRouter.post('/', requireAuth, requireRole('admin'), async (req, res) => {
  res.status(201).json(await service.create(req.body));
});

roomsRouter.patch('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  res.json(await service.update(Number(req.params.id), req.body));
});

roomsRouter.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  res.json(await service.remove(Number(req.params.id)));
});

// Роут готов; multer (uploadRoomPhoto) и service.addPhoto - задание дня 2
roomsRouter.post('/:id/photo', requireAuth, requireRole('admin'), uploadRoomPhoto, async (req, res) => {
  res.json(await service.addPhoto(Number(req.params.id), req.file));
});