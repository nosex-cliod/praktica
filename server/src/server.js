import { app } from './app.js';
import { config } from './shared/config.js';

app.listen(config.port, () => {
  console.log(`ITBook API запущен: http://localhost:${config.port}`);
});