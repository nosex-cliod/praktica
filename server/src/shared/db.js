import pg from 'pg';
import { config } from './config.js';

// DATE (oid 1082) по умолчанию превращается в JS Date и "съезжает" при JSON.
// Отдаём дату строкой 'YYYY-MM-DD' - как в контракте API.
pg.types.setTypeParser(1082, (value) => value);

// Pool - пул переиспользуемых соединений. Не открывай соединение на каждый запрос.
export const pool = new pg.Pool({ connectionString: config.databaseUrl });

// ЕДИНСТВЕННЫЙ способ ходить в БД: параметризованный запрос.
// ХОРОШО: query('SELECT * FROM rooms WHERE name ILIKE $1', [`%${q}%`])
// ПЛОХО:  query(`... ILIKE '%${q}%'`)  <- SQL-инъекция
export const query = (text, params) => pool.query(text, params);