const mongoose = require('mongoose');

const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];
const TASK_PRIORITIES = ['Low', 'Medium', 'High'];
const TASK_FIELDS = ['title', 'description', 'project', 'status', 'priority', 'dueDate'];

const isValidDate = (value) => value === null
  || (typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Date.parse(value)));

const validateTaskFields = (body, { requireTitle = false } = {}) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'A task object is required';
  }
  if (requireTitle && (typeof body.title !== 'string' || !body.title.trim())) {
    return 'Task title is required';
  }
  if (Object.hasOwn(body, 'title') && (typeof body.title !== 'string' || !body.title.trim())) {
    return 'Task title must be a non-empty string';
  }
  if (Object.hasOwn(body, 'description') && typeof body.description !== 'string') {
    return 'Task description must be a string';
  }
  if (Object.hasOwn(body, 'project') && !mongoose.isValidObjectId(body.project)) {
    return 'Invalid project ID';
  }
  if (Object.hasOwn(body, 'status') && !TASK_STATUSES.includes(body.status)) {
    return 'Task status is invalid';
  }
  if (Object.hasOwn(body, 'priority') && !TASK_PRIORITIES.includes(body.priority)) {
    return 'Task priority is invalid';
  }
  if (Object.hasOwn(body, 'dueDate') && !isValidDate(body.dueDate)) {
    return 'dueDate must be a valid date';
  }
  return null;
};

const taskFieldsFrom = (body) => Object.fromEntries(
  TASK_FIELDS
    .filter((field) => Object.hasOwn(body, field))
    .map((field) => [field, field === 'title' ? body[field].trim() : body[field]]),
);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const createTaskController = (Task, Project) => {
  const createTask = async (req, res, next) => {
    const validationError = validateTaskFields(req.body, { requireTitle: true });
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    if (!req.body.project) {
      return res.status(400).json({ success: false, message: 'Project is required' });
    }

    try {
      const project = await Project.findOne({
        _id: req.body.project,
        owner: req.user._id,
      });
      if (!project) {
        return res.status(404).json({ success: false, message: 'Project not found' });
      }

      const task = await Task.create({
        ...taskFieldsFrom(req.body),
        owner: req.user._id,
      });
      return res.status(201).json({
        success: true,
        message: 'Task created successfully',
        task,
      });
    } catch (error) {
      return next(error);
    }
  };

  const getTasks = async (req, res, next) => {
    const { search, status, priority, project } = req.query;
    if (status && !TASK_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Task status filter is invalid' });
    }
    if (priority && !TASK_PRIORITIES.includes(priority)) {
      return res.status(400).json({ success: false, message: 'Task priority filter is invalid' });
    }
    if (project && !mongoose.isValidObjectId(project)) {
      return res.status(400).json({ success: false, message: 'Invalid project ID' });
    }

    const filter = { owner: req.user._id };
    if (search) filter.title = { $regex: escapeRegex(search), $options: 'i' };
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (project) filter.project = project;

    try {
      const tasks = await Task.find(filter);
      return res.status(200).json({ success: true, tasks });
    } catch (error) {
      return next(error);
    }
  };

  const getTask = async (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID' });
    }

    try {
      const task = await Task.findOne({ _id: req.params.id, owner: req.user._id });
      if (!task) {
        return res.status(404).json({ success: false, message: 'Task not found' });
      }
      return res.status(200).json({ success: true, task });
    } catch (error) {
      return next(error);
    }
  };

  const updateTask = async (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID' });
    }
    const validationError = validateTaskFields(req.body);
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }
    const updates = taskFieldsFrom(req.body);
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: 'At least one task field is required' });
    }

    try {
      const task = await Task.findOne({ _id: req.params.id, owner: req.user._id });
      if (!task) {
        return res.status(404).json({ success: false, message: 'Task not found' });
      }

      if (updates.project) {
        const project = await Project.findOne({ _id: updates.project, owner: req.user._id });
        if (!project) {
          return res.status(404).json({ success: false, message: 'Project not found' });
        }
      }

      const updatedTask = await Task.findOneAndUpdate(
        { _id: req.params.id, owner: req.user._id },
        updates,
        { new: true, runValidators: true },
      );
      if (!updatedTask) {
        return res.status(404).json({ success: false, message: 'Task not found' });
      }
      return res.status(200).json({
        success: true,
        message: 'Task updated successfully',
        task: updatedTask,
      });
    } catch (error) {
      return next(error);
    }
  };

  const deleteTask = async (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID' });
    }

    try {
      const task = await Task.findOneAndDelete({
        _id: req.params.id,
        owner: req.user._id,
      });
      if (!task) {
        return res.status(404).json({ success: false, message: 'Task not found' });
      }
      return res.status(200).json({ success: true, message: 'Task deleted successfully' });
    } catch (error) {
      return next(error);
    }
  };

  return { createTask, getTasks, getTask, updateTask, deleteTask };
};

module.exports = { createTaskController };
