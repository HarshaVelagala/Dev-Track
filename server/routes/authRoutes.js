const express = require('express');
const { createAuthController } = require('../controllers/authController');
const { createAuthMiddleware } = require('../middleware/authMiddleware');

const createAuthRoutes = (User) => {
  const router = express.Router();
  const controller = createAuthController(User);

  router.post('/register', controller.register);
  router.post('/login', controller.login);
  router.get('/me', createAuthMiddleware(User), controller.getCurrentUser);

  return router;
};

module.exports = createAuthRoutes;
