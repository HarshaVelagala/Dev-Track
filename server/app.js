const express = require('express');
const cors = require('cors');
const User = require('./models/User');
const healthRoutes = require('./routes/healthRoutes');
const createAuthRoutes = require('./routes/authRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const createApp = ({ userModel = User } = {}) => {
  const app = express();

  app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
  }));
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/v1/health', healthRoutes);
  app.use('/api/v1/auth', createAuthRoutes(userModel));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

module.exports = { createApp };
