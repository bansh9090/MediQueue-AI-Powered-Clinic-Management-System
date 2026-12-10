const normalizeOrigin = (origin) => (origin ? origin.trim().replace(/\/+$/, '') : '');

const BASE_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'https://mediqueue-clinic-management.vercel.app',
  'https://mediqueue-healthcare-system.vercel.app',
];

const VERCEL_PREVIEW_ORIGIN_REGEX =
  /^https:\/\/mediqueue-healthcare-system-[a-z0-9-]+\.vercel\.app$/;

const getAllowedOrigins = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  const configured = [process.env.CLIENT_URL, process.env.CLIENT_URLS]
    .filter(Boolean)
    .flatMap((val) => val.split(','))
    .map(normalizeOrigin)
    .filter(Boolean);

  const devOrigins = isProduction
    ? []
    : ['http://localhost:3000', 'http://127.0.0.1:5173', 'http://127.0.0.1:3000'];

  return [...new Set([...BASE_ALLOWED_ORIGINS, ...devOrigins, ...configured])];
};

const isOriginAllowed = (origin) => {
  const normalized = normalizeOrigin(origin);
  const allowedOrigins = getAllowedOrigins();

  return (
    allowedOrigins.includes(normalized) ||
    VERCEL_PREVIEW_ORIGIN_REGEX.test(normalized)
  );
};

const corsOriginCheck = (origin, callback) => {
  // Allow non-browser / server-to-server requests without an Origin header
  if (!origin) {
    return callback(null, true);
  }

  if (isOriginAllowed(origin)) {
    return callback(null, true);
  }

  console.warn(`[CORS] Blocked request from unauthorized origin: ${origin}`);
  return callback(null, false);
};

const corsOptions = {
  origin: corsOriginCheck,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
  optionsSuccessStatus: 204,
};

module.exports = {
  getAllowedOrigins,
  corsOriginCheck,
  corsOptions,
};
