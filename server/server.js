import 'dotenv/config';
import express    from 'express';
import cors       from 'cors';
import helmet     from 'helmet';
import morgan     from 'morgan';
import rateLimit  from 'express-rate-limit';
import connectDB  from './config/db.js';
import authRoutes   from './routes/auth.js';
import walletRoutes from './routes/wallet.js';
import vtuRoutes    from './routes/vtu.js';
import dashboardRoutes from './routes/dashboard.js';
import transactionRoutes from './routes/transactions.js';
import notificationRoutes from './routes/notifications.js';
import billsRoutes from './routes/bills.js';   

// Diagnostic — remove once everything works
console.log('--- ENV DEBUG ---');
console.log('process.cwd()               =', process.cwd());
console.log('NIN_MOCK                    =', process.env.NIN_MOCK);
console.log('MONNIFY_MOCK                =', process.env.MONNIFY_MOCK);
console.log('MONNIFY_BASE_URL            =', process.env.MONNIFY_BASE_URL);
console.log('MONNIFY_API_KEY             =', process.env.MONNIFY_API_KEY ? '(set)' : '(MISSING)');
console.log('MONNIFY_SECRET_KEY          =', process.env.MONNIFY_SECRET_KEY ? '(set)' : '(MISSING)');
console.log('MONNIFY_CONTRACT_CODE       =', process.env.MONNIFY_CONTRACT_CODE);
console.log('-----------------');

connectDB();

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));

// ─── Root Route ───────────────────────────
app.get('/', (req, res) => {
  res.json({
    message: 'VTU Backend API is running ✅',
    version: '1.0.0',
    routes: {
      auth:    '/api/auth',
      wallet:  '/api/wallet',
      vtu:     '/api/vtu',
      bills:   '/api/bills',         // ← ADD
      dashboard:    '/api/dashboard',
      transactions: '/api/transactions',
      notifications:'/api/notifications',
    },
  });
});

// ─── API Routes ───────────────────────────
app.use('/api/auth',   authRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/vtu',    vtuRoutes);
app.use('/api/bills',  billsRoutes);      // ← ADD
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/notifications', notificationRoutes);

// ─── 404 Handler ──────────────────────────
app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.originalUrl} not found` });
});

// ─── Global Error Handler ─────────────────
app.use((err, req, res, next) => {
  console.error(`[${req.method}] ${req.originalUrl} →`, err.message);
  res.status(err.status || 500).json({ message: err.message });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));