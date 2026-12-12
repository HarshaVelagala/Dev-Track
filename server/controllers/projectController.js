const mongoose = require('mongoose');

const PROJECT_STATUSES = ['Active', 'Completed', 'On Hold'];
const PROJECT_FIELDS = ['name', 'description', 'status', 'startDate', 'dueDate'];

const isValidDate = (value) => value === null
  || (typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Date.parse(value)));

const validateProjectFields = (body, { requireName = false } = {}) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'A project object is required';
  }

  if (requireName && (typeof body.name !== 'string' || !body.name.trim())) {
    return 'Project name is required';
  }
  if (Object.hasOwn(body, 'name') && (typeof body.name !== 'string' || !body.name.trim())) {
    return 'Project name must be a non-empty string';
  }
  if (Object.hasOwn(body, 'description') && typeof body.description !== 'string') {
    return 'Project description must be a string';
  }
  if (Object.hasOwn(body, 'status') && !PROJECT_STATUSES.includes(body.status)) {
    return 'Project status is invalid';
  }
  for (const field of ['startDate', 'dueDate']) {
    if (Object.hasOwn(body, field) && !isValidDate(body[field])) {
      return `${field} must be a valid date`;
    }
  }
  return null;
};

const projectFieldsFrom = (body) => Object.fromEntries(
  PROJECT_FIELDS
    .filter((field) => Object.hasOwn(body, field))
    .map((field) => [field, field === 'name' ? body[field].trim() : body[field]]),
);

const createProjectController = (Project, Task, startSession) => {
  const createProject = async (req, res, next) => {
    const validationError = validateProjectFields(req.body, { requireName: true });
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    try {
      const project = await Project.create({
        ...projectFieldsFrom(req.body),
        owner: req.user._id,
      });
      return res.status(201).json({
        success: true,
        message: 'Project created successfully',
        project,
      });
    } catch (error) {
      return next(error);
    }
  };

  const getProjects = async (req, res, next) => {
    try {
      const projects = await Project.find({ owner: req.user._id });
      return res.status(200).json({ success: true, projects });
    } catch (error) {
      return next(error);
    }
  };

  const getProject = async (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid project ID' });
    }

    try {
      const project = await Project.findOne({ _id: req.params.id, owner: req.user._id });
      if (!project) {
        return res.status(404).json({ success: false, message: 'Project not found' });
      }
      return res.status(200).json({ success: true, project });
    } catch (error) {
      return next(error);
    }
  };

  const updateProject = async (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid project ID' });
    }
    const validationError = validateProjectFields(req.body);
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }
    const updates = projectFieldsFrom(req.body);
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: 'At least one project field is required' });
    }

    try {
      const project = await Project.findOneAndUpdate(
        { _id: req.params.id, owner: req.user._id },
        updates,
        { new: true, runValidators: true },
      );
      if (!project) {
        return res.status(404).json({ success: false, message: 'Project not found' });
      }
      return res.status(200).json({ success: true, message: 'Project updated successfully', project });
    } catch (error) {
      return next(error);
    }
  };

  const deleteProject = async (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid project ID' });
    }

    try {
      const session = await startSession();
      let project;
      try {
        await session.withTransaction(async () => {
          project = await Project.findOneAndDelete({
            _id: req.params.id,
            owner: req.user._id,
          }, { session });

          if (project) {
            await Task.deleteMany({
              project: project._id,
              owner: req.user._id,
            }, { session });
          }
        });
      } finally {
        await session.endSession();
      }

      if (!project) {
        return res.status(404).json({ success: false, message: 'Project not found' });
      }
      return res.status(200).json({ success: true, message: 'Project deleted successfully' });
    } catch (error) {
      return next(error);
    }
  };

  return { createProject, getProjects, getProject, updateProject, deleteProject };
};

module.exports = { createProjectController };
