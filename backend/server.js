require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const connectDB = require('./config/db');
const { initSocket } = require('./config/socket');
const { corsOptions, getAllowedOrigins } = require('./config/cors');
const { errorHandler, notFound } = require('./middleware/errorMiddleware');

// Route imports
const authRoutes = require('./routes/authRoutes');
const doctorRoutes = require('./routes/doctorRoutes');
const slotRoutes = require('./routes/slotRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const receptionistRoutes = require('./routes/receptionistRoutes');
const medicalNoteRoutes = require('./routes/medicalNoteRoutes');
const adminRoutes = require('./routes/adminRoutes');

// Initialize app & server
const app = express();
app.set('trust proxy', 1); // Required behind Render/Vercel reverse proxies for accurate rate limiting
const server = http.createServer(app);

// Connect to MongoDB
connectDB();

// Initialize Socket.io
initSocket(server);

// CORS must be registered before security, rate-limit, and API routes (handles preflight OPTIONS too)
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Security & Core Middleware
app.use(
  helmet({
    contentSecurityPolicy: false, // Allows flexible API interaction in dev
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// Basic Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500, // limit each IP to 500 requests per window
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes.',
  },
});
app.use('/api', limiter);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    service: 'MediQueue API',
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/slots', slotRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/staff', receptionistRoutes);
app.use('/api/notes', medicalNoteRoutes);
app.use('/api/admin', adminRoutes);

// Error Handling Middleware
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(
      `[MediQueue Server] Running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT} | Allowed CORS origins: ${getAllowedOrigins().join(', ') || '(none)'}`
    );
  });
}

module.exports = { app, server };
