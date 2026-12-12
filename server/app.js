const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const User = require('./models/User');
const Project = require('./models/Project');
const Task = require('./models/Task');
const healthRoutes = require('./routes/healthRoutes');
const createAuthRoutes = require('./routes/authRoutes');
const createProjectRoutes = require('./routes/projectRoutes');
const createTaskRoutes = require('./routes/taskRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const createApp = ({
  userModel = User,
  projectModel = Project,
  taskModel = Task,
  startSession = () => mongoose.startSession(),
} = {}) => {
  const app = express();

  app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
  }));
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/v1/health', healthRoutes);
  app.use('/api/v1/auth', createAuthRoutes(userModel));
  app.use('/api/v1/projects', createProjectRoutes(
    userModel,
    projectModel,
    taskModel,
    startSession,
  ));
  app.use('/api/v1/tasks', createTaskRoutes(userModel, taskModel, projectModel));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

module.exports = { createApp };
