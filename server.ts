import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {
  bootstrapAdminCredential,
  getAdminAuthStatus,
  issueAdminToken,
  revokeAdminBearerHeader,
  verifyAdminBearerHeader,
  verifyAdminLogin,
} from './server/adminAuth.ts';
import {
  createOrderRecord,
  deleteOrderRecord,
  isSupabaseConfigured,
  listAllOrders,
  resetDemoOrders,
  toPublicSlot,
  updateOrderRecord,
} from './server/orderStore.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const check = verifyAdminBearerHeader(req.headers.authorization);
  if (!check.valid) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  res.locals.adminEmail = check.email;
  next();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Public squad slot lock endpoint (strictly omits customer PII: email, phone, notes)
  app.get('/api/slots', async (_req: Request, res: Response) => {
    try {
      const orders = await listAllOrders();
      res.json({
        slots: orders.map(toPublicSlot),
        storageMode: isSupabaseConfigured() ? 'supabase' : 'local',
      });
    } catch (err) {
      console.error('Failed to list slots:', err);
      res.status(500).json({ error: 'Unable to load squad availability.' });
    }
  });

  // Public jersey reservation endpoint
  app.post('/api/reservations', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = await createOrderRecord({
        fullName: body.fullName,
        jerseyName: body.jerseyName,
        jerseyNumber: body.jerseyNumber,
        size: body.size,
        finish: body.finish,
        email: body.email,
        phone: body.phone,
        pickupMethod: body.pickupMethod,
        notes: body.notes,
      });

      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.status(201).json({
        order: result.order,
        slot: toPublicSlot(result.order),
      });
    } catch (err) {
      console.error('Failed to create reservation:', err);
      res.status(500).json({ error: 'Unable to save reservation right now.' });
    }
  });

  // Demo reset endpoint (admin-authenticated when Supabase is configured, open in local preview demo)
  app.post('/api/reservations/reset', async (req: Request, res: Response) => {
    try {
      if (isSupabaseConfigured()) {
        const check = verifyAdminBearerHeader(req.headers.authorization);
        if (!check.valid) {
          res.status(401).json({ error: 'Admin sign-in required to reset live database.' });
          return;
        }
      }
      const orders = await resetDemoOrders();
      res.json({ slots: orders.map(toPublicSlot) });
    } catch (err) {
      console.error('Failed to reset reservations:', err);
      res.status(500).json({ error: 'Unable to reset reservations.' });
    }
  });

  // Admin auth status
  app.get('/api/admin/status', (req: Request, res: Response) => {
    const status = getAdminAuthStatus();
    const sessionCheck = verifyAdminBearerHeader(req.headers.authorization);
    res.json({
      configured: status.configured,
      defaultEmail: status.defaultEmail,
      authenticated: sessionCheck.valid,
      adminEmail: sessionCheck.email ?? null,
      storageMode: isSupabaseConfigured() ? 'supabase' : 'local',
    });
  });

  // One-time first-run admin credential setup (locks automatically once claimed or env var set)
  app.post('/api/admin/bootstrap', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const email = typeof body.email === 'string' ? body.email : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const result = bootstrapAdminCredential({ email, password });
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      const session = issueAdminToken(result.email);
      res.status(201).json({
        token: session.token,
        expiresAt: session.expiresAt,
        email: result.email,
      });
    } catch (err) {
      console.error('Admin bootstrap failed:', err);
      res.status(500).json({ error: 'Unable to initialize admin credentials.' });
    }
  });

  // Admin login
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const verified = verifyAdminLogin({ email, password });
    if (!verified.ok) {
      res.status(401).json({ error: verified.error });
      return;
    }
    const session = issueAdminToken(verified.email);
    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      email: verified.email,
    });
  });

  // Admin logout
  app.post('/api/admin/logout', (req: Request, res: Response) => {
    revokeAdminBearerHeader(req.headers.authorization);
    res.json({ ok: true });
  });

  // Admin: list every full order detail
  app.get('/api/admin/orders', requireAdmin, async (_req: Request, res: Response) => {
    try {
      const orders = await listAllOrders();
      res.json({
        orders,
        storageMode: isSupabaseConfigured() ? 'supabase' : 'local',
      });
    } catch (err) {
      console.error('Admin orders fetch failed:', err);
      res.status(500).json({ error: 'Unable to load orders.' });
    }
  });

  // Admin: update order status / pickup / notes
  app.patch('/api/admin/orders/:number', requireAdmin, async (req: Request, res: Response) => {
    try {
      const num = Number.parseInt(String(req.params.number ?? ''), 10);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = await updateOrderRecord(num, {
        status: body.status,
        notes: body.notes,
        pickupMethod: body.pickupMethod,
      });
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ order: result.order });
    } catch (err) {
      console.error('Admin order update failed:', err);
      res.status(500).json({ error: 'Unable to update order.' });
    }
  });

  // Admin: cancel/delete order (releases number back to grid)
  app.delete('/api/admin/orders/:number', requireAdmin, async (req: Request, res: Response) => {
    try {
      const num = Number.parseInt(String(req.params.number ?? ''), 10);
      const result = await deleteOrderRecord(num);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ ok: true, releasedNumber: num });
    } catch (err) {
      console.error('Admin order delete failed:', err);
      res.status(500).json({ error: 'Unable to delete order.' });
    }
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      // Share the app's own HTTP server for hot-reload so no extra port (24678) is needed.
      server: {
        middlewareMode: true,
        ws: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
        return;
      }
      res.status(404).send('Build output not found.');
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server error:', err);
  process.exit(1);
});