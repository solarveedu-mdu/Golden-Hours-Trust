import { Router, type Request, type Response } from 'express';
import { z, type ZodObject, type ZodRawShape } from 'zod';
import type { AdminRole } from '@prisma/client';
import { HttpError, notFound } from '../utils/httpError.js';
import { requireRole } from '../middleware/adminAuth.js';

/** Query params shared by every admin list endpoint. Extra keys are resource-specific filters. */
export const listParams = z
  .object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    q: z.string().trim().max(100).optional(),
    sort: z.string().trim().max(40).optional(),
    order: z.enum(['asc', 'desc']).optional(),
  })
  .passthrough();
export type ListParams = z.infer<typeof listParams>;

type Where = Record<string, unknown>;
// Prisma delegates share this shape; the factory works across models.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Delegate = any;

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => unknown;
}

export interface ResourceConfig<T = Record<string, unknown>> {
  delegate: () => Delegate;
  /** Zod schema for create; `.partial()` is used for updates unless updateSchema is given. */
  schema?: ZodObject<ZodRawShape>;
  updateSchema?: ZodObject<ZodRawShape>;
  /** Build the OR conditions for the free-text search box. */
  search?: (q: string) => Where[];
  /** Whitelisted sort fields (prevents sorting by arbitrary/sensitive columns). */
  sortable: string[];
  defaultSort: [string, 'asc' | 'desc'];
  /** Resource filters: query key → Prisma where fragment (return undefined to ignore). */
  filters?: Record<string, (value: string) => Where | undefined>;
  baseWhere?: Where;
  include?: Record<string, unknown>;
  listInclude?: Record<string, unknown>;
  select?: Record<string, unknown>;
  /** Convert validated input to Prisma data (slugs, JSON columns, hashing…). */
  toDb?: (data: Record<string, unknown>, ctx: { existing?: T; req: Request; res: Response }) => Promise<Record<string, unknown>> | Record<string, unknown>;
  serialize?: (row: T) => unknown;
  /** Hook run after any successful write (e.g. clear caches). */
  afterWrite?: () => void;
  beforeDelete?: (row: T, ctx: { req: Request; res: Response }) => Promise<void> | void;
  afterDelete?: (row: T) => Promise<void> | void;
  allow?: { create?: boolean; update?: boolean; delete?: boolean; reorder?: boolean };
  roles?: AdminRole[];
  csv?: { filename: string; columns: CsvColumn<T>[] };
}

const parseId = (raw: string) => {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Invalid ID');
  return id;
};

function validationError(error: z.ZodError) {
  const fields: Record<string, string> = {};
  for (const i of error.issues) {
    const k = i.path.join('.') || '_';
    fields[k] ??= i.message;
  }
  return new HttpError(422, 'Please check the highlighted fields.', { fields });
}

export function buildWhere<T>(cfg: ResourceConfig<T>, params: Record<string, unknown>): Where {
  const and: Where[] = [];
  if (cfg.baseWhere) and.push(cfg.baseWhere);
  const q = typeof params.q === 'string' ? params.q.trim() : '';
  if (q && cfg.search) and.push({ OR: cfg.search(q) });
  for (const [key, fn] of Object.entries(cfg.filters ?? {})) {
    const v = params[key];
    if (typeof v === 'string' && v !== '' && v.length <= 100) {
      const frag = fn(v);
      if (frag) and.push(frag);
    }
  }
  return and.length ? { AND: and } : {};
}

function orderBy<T>(cfg: ResourceConfig<T>, params: ListParams) {
  const field = params.sort && cfg.sortable.includes(params.sort) ? params.sort : cfg.defaultSort[0];
  const dir = params.order ?? (field === cfg.defaultSort[0] ? cfg.defaultSort[1] : 'asc');
  // Stable ordering for pagination.
  return field === 'id' ? [{ id: dir }] : [{ [field]: dir }, { id: 'desc' }];
}

/** CSV cell escaping incl. protection against spreadsheet formula injection. */
export function csvCell(v: unknown): string {
  if (v === null || v === undefined) return '';
  let s = v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function sendCsv<T>(res: Response, filename: string, columns: CsvColumn<T>[], rows: T[]) {
  const lines = [columns.map((c) => csvCell(c.header)).join(','), ...rows.map((r) => columns.map((c) => csvCell(c.value(r))).join(','))];
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="${filename}-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send('﻿' + lines.join('\r\n'));
}

export function resourceRouter<T extends { id: number }>(cfg: ResourceConfig<T>) {
  const r = Router();
  const allow = { create: true, update: true, delete: true, reorder: false, ...cfg.allow };
  const ser = (row: T) => (cfg.serialize ? cfg.serialize(row) : row);
  if (cfg.roles) r.use(requireRole(...cfg.roles));

  r.get('/', async (req, res) => {
    const parsed = listParams.safeParse(req.query);
    if (!parsed.success) throw validationError(parsed.error);
    const p = parsed.data;
    const where = buildWhere(cfg, p);
    const [items, total] = await Promise.all([
      cfg.delegate().findMany({
        where,
        orderBy: orderBy(cfg, p),
        skip: (p.page - 1) * p.pageSize,
        take: p.pageSize,
        ...(cfg.select ? { select: cfg.select } : { include: cfg.listInclude ?? cfg.include }),
      }),
      cfg.delegate().count({ where }),
    ]);
    res.json({ success: true, data: { items: (items as T[]).map(ser), total, page: p.page, pageSize: p.pageSize, pages: Math.ceil(total / p.pageSize) } });
  });

  if (cfg.csv) {
    const csv = cfg.csv;
    r.get('/export.csv', async (req, res) => {
      const where = buildWhere(cfg, req.query as Record<string, unknown>);
      const rows = (await cfg.delegate().findMany({ where, orderBy: orderBy(cfg, listParams.parse({})), take: 10000, include: cfg.include })) as T[];
      sendCsv(res, csv.filename, csv.columns, rows);
    });
  }

  if (allow.reorder) {
    r.post('/reorder', async (req, res) => {
      const parsed = z.object({ ids: z.array(z.number().int().positive()).min(1).max(500) }).safeParse(req.body);
      if (!parsed.success) throw validationError(parsed.error);
      const d = cfg.delegate();
      await Promise.all(parsed.data.ids.map((id, i) => d.update({ where: { id }, data: { sortOrder: i } })));
      cfg.afterWrite?.();
      res.json({ success: true });
    });
  }

  r.get('/:id', async (req, res) => {
    const row = await cfg.delegate().findFirst({ where: { id: parseId(String(req.params.id)), ...(cfg.baseWhere ?? {}) }, include: cfg.include });
    if (!row) throw notFound();
    res.json({ success: true, data: ser(row as T) });
  });

  if (allow.create && cfg.schema) {
    const schema = cfg.schema;
    r.post('/', async (req, res) => {
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) throw validationError(parsed.error);
      const data = cfg.toDb ? await cfg.toDb(parsed.data, { req, res }) : parsed.data;
      const row = await cfg.delegate().create({ data, include: cfg.include });
      cfg.afterWrite?.();
      res.status(201).json({ success: true, message: 'Created successfully.', data: ser(row as T) });
    });
  }

  if (allow.update && (cfg.updateSchema || cfg.schema)) {
    const schema = cfg.updateSchema ?? cfg.schema!.partial();
    r.put('/:id', async (req, res) => {
      const id = parseId(String(req.params.id));
      const existing = (await cfg.delegate().findFirst({ where: { id, ...(cfg.baseWhere ?? {}) } })) as T | null;
      if (!existing) throw notFound();
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) throw validationError(parsed.error);
      const data = cfg.toDb ? await cfg.toDb(parsed.data, { existing, req, res }) : parsed.data;
      const row = await cfg.delegate().update({ where: { id }, data, include: cfg.include });
      cfg.afterWrite?.();
      res.json({ success: true, message: 'Saved successfully.', data: ser(row as T) });
    });
  }

  if (allow.delete) {
    r.delete('/:id', async (req, res) => {
      const id = parseId(String(req.params.id));
      const existing = (await cfg.delegate().findFirst({ where: { id, ...(cfg.baseWhere ?? {}) } })) as T | null;
      if (!existing) throw notFound();
      await cfg.beforeDelete?.(existing, { req, res });
      await cfg.delegate().delete({ where: { id } });
      await cfg.afterDelete?.(existing);
      cfg.afterWrite?.();
      res.json({ success: true, message: 'Deleted.' });
    });
  }

  return r;
}
