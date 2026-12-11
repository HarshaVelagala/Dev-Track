const express = require('express');
const { createProjectController } = require('../controllers/projectController');
const { createAuthMiddleware } = require('../middleware/authMiddleware');

const createProjectRoutes = (User, Project) => {
  const router = express.Router();
  const controller = createProjectController(Project);
  const authenticate = createAuthMiddleware(User);

  router.post('/', authenticate, controller.createProject);
  router.get('/', authenticate, controller.getProjects);
  router.get('/:id', authenticate, controller.getProject);
  router.put('/:id', authenticate, controller.updateProject);
  router.delete('/:id', authenticate, controller.deleteProject);

  return router;
};

module.exports = createProjectRoutes;
