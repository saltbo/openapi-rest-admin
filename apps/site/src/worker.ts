import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { authors, books } from './records';

type DemoRecord = { id: number };

const collection = (records: DemoRecord[]) =>
  new Hono()
    .get('/', (c) => {
      const page = Number(c.req.query('page') ?? 1);
      const pageSize = Number(c.req.query('pageSize') ?? 20);
      const start = (page - 1) * pageSize;
      return c.json({
        data: records.slice(start, start + pageSize),
        page,
        pageSize,
        total: records.length,
      });
    })
    .get('/:id', (c) => {
      const record = records.find(({ id }) => String(id) === c.req.param('id'));
      return record ? c.json(record) : c.json({ message: 'Not found' }, 404);
    });

const app = new Hono()
  .use(cors())
  .route('/api/authors', collection(authors))
  .route('/api/books', collection(books));

export default app;
