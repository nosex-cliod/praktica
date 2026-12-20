// НАСТРОЙКА MULTER ДЛЯ ЗАГРУЗКИ ФОТО КОМНАТ (день 2)
// Имя файла генерируем сами (randomUUID + расширение из mimetype) —
// клиентскому имени файла не доверяем. Пропускаем только jpeg/png/webp,
// размер ограничиваем config.maxPhotoMb (по умолчанию 2 МБ).
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { config } from '../config.js';
import { AppError } from '../errors.js';

const EXT_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, config.uploadDir),
  filename: (req, file, cb) => cb(null, `${randomUUID()}${EXT_BY_MIME[file.mimetype] || ''}`),
});

function fileFilter(req, file, cb) {
  if (!EXT_BY_MIME[file.mimetype]) {
    return cb(new AppError(400, 'VALIDATION', 'Недопустимый тип файла'));
  }
  return cb(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: config.maxPhotoMb * 1024 * 1024 },
});

export const uploadRoomPhoto = upload.single('photo');
