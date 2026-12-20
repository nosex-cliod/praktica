// Единая ошибка приложения. В service - только `throw new AppError(...)`,
// никаких res.json в бизнес-логике!
export class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Коды: 400 VALIDATION | 401 UNAUTHORIZED | 403 FORBIDDEN | 404 NOT_FOUND
//       409 SLOT_TAKEN / EMAIL_TAKEN | 501 NOT_IMPLEMENTED (заглушки шаблона)

// errorHandler подключается в app.js САМЫМ ПОСЛЕДНИМ.
// Express 5 сам приносит сюда ошибки из async-обработчиков.
export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }
  // Нарушение уникальности в БД (например, гонка двух броней одного слота)
  if (err.code === '23505') {
    return res.status(409).json({ error: { code: 'CONFLICT', message: 'Нарушение уникальности данных' } });
  }
  // Ошибки multer (лимит размера и т.п.)
  if (err.name === 'MulterError') {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Файл слишком большой' : 'Ошибка загрузки файла';
    return res.status(400).json({ error: { code: 'VALIDATION', message } });
  }
  // Битый JSON в теле запроса
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'VALIDATION', message: 'Некорректный JSON' } });
  }
  console.error('Необработанная ошибка:', err);
  return res.status(500).json({ error: { code: 'INTERNAL', message: 'Внутренняя ошибка сервера' } });
}