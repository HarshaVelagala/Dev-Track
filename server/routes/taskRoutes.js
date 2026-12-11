const express = require('express');
const { createTaskController } = require('../controllers/taskController');
const { createAuthMiddleware } = require('../middleware/authMiddleware');

const createTaskRoutes = (User, Task, Project) => {
  const router = express.Router();
  const controller = createTaskController(Task, Project);
  const authenticate = createAuthMiddleware(User);

  router.post('/', authenticate, controller.createTask);
  router.get('/', authenticate, controller.getTasks);
  router.get('/:id', authenticate, controller.getTask);
  router.put('/:id', authenticate, controller.updateTask);
  router.delete('/:id', authenticate, controller.deleteTask);

  return router;
};

module.exports = createTaskRoutes;
