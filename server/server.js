require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('./config/db');
const { createApp } = require('./app');

const app = createApp();

const port = Number(process.env.PORT) || 5000;
let httpServer;
let isShuttingDown = false;

const startServer = async () => {
  try {
    await connectDB();
    httpServer = app.listen(port, '0.0.0.0', () => {
      console.log(`Server running on port ${port}`);
    });
  } catch (error) {
    console.error(`Server startup failed: ${error.message}`);
    process.exitCode = 1;
  }
};

const shutdown = async (signal) => {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  console.log(`Received ${signal}. Shutting down gracefully.`);

  let exitCode = 0;

  try {
    if (httpServer) {
      await new Promise((resolve, reject) => {
        httpServer.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });
    }

    await disconnectDB();
  } catch (error) {
    exitCode = 1;
    console.error(`Graceful shutdown failed: ${error.message}`);
  }

  process.exit(mongoose.connection.readyState === 0 ? exitCode : 1);
};

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

startServer();
