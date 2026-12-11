const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { after, before, test } = require('node:test');
const { createApp } = require('../app');

process.env.JWT_SECRET = 'task-test-secret-only';

const ownerA = new mongoose.Types.ObjectId();
const ownerB = new mongoose.Types.ObjectId();
const projectA = new mongoose.Types.ObjectId();
const projectB = new mongoose.Types.ObjectId();
let users;
let projects;
let tasks;
let server;
let baseUrl;

const sameId = (left, right) => String(left) === String(right);

class FakeUser {
  static async findById(id) {
    return users.find((user) => sameId(user._id, id)) || null;
  }
}

class FakeProject {
  static async findOne({ _id, owner }) {
    return projects.find((project) => sameId(project._id, _id)
      && sameId(project.owner, owner)) || null;
  }
}

const matches = (task, filter) => Object.entries(filter).every(([key, value]) => {
  if (key === 'title' && value.$regex) {
    return new RegExp(value.$regex, value.$options).test(task.title);
  }
  return sameId(task[key], value) || task[key] === value;
});

class FakeTask {
  static async create(fields) {
    const task = {
      _id: new mongoose.Types.ObjectId(),
      ...fields,
      status: fields.status || 'Pending',
      priority: fields.priority || 'Medium',
      description: fields.description || '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    tasks.push(task);
    return task;
  }

  static async find(filter) {
    return tasks.filter((task) => matches(task, filter));
  }

  static async findOne(filter) {
    return tasks.find((task) => matches(task, filter)) || null;
  }

  static async findOneAndUpdate(filter, updates) {
    const task = tasks.find((item) => matches(item, filter));
    if (!task) return null;
    Object.assign(task, updates, { updatedAt: new Date() });
    return task;
  }

  static async findOneAndDelete(filter) {
    const index = tasks.findIndex((task) => matches(task, filter));
    if (index === -1) return null;
    return tasks.splice(index, 1)[0];
  }
}

const tokenFor = (id) => jwt.sign({ sub: String(id) }, process.env.JWT_SECRET);

const request = async (path, { method = 'GET', body, userId = ownerA } = {}) => {
  const headers = { authorization: `Bearer ${tokenFor(userId)}` };
  if (body) headers['content-type'] = 'application/json';
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { response, data: await response.json() };
};

before(async () => {
  users = [
    { _id: ownerA, name: 'Owner A' },
    { _id: ownerB, name: 'Owner B' },
  ];
  projects = [
    { _id: projectA, owner: ownerA },
    { _id: projectB, owner: ownerB },
  ];
  tasks = [];
  server = createApp({
    userModel: FakeUser,
    projectModel: FakeProject,
    taskModel: FakeTask,
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/tasks`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('Task model requires title, project, and owner', async () => {
  const Task = require('../models/Task');
  const task = new Task({});
  await assert.rejects(task.validate(), (error) => {
    assert.ok(error.errors.title);
    assert.ok(error.errors.project);
    assert.ok(error.errors.owner);
    return true;
  });
});

test('creates a task under an owned project and ignores submitted owner', async () => {
  const { response, data } = await request('/', {
    method: 'POST',
    body: {
      title: '  Ship API  ',
      project: String(projectA),
      owner: String(ownerB),
      dueDate: '2026-12-20',
    },
  });
  assert.equal(response.status, 201);
  assert.equal(data.task.title, 'Ship API');
  assert.equal(data.task.status, 'Pending');
  assert.equal(data.task.priority, 'Medium');
  assert.equal(sameId(data.task.owner, ownerA), true);
  assert.equal(data.task.owner.password, undefined);
});

test('rejects a missing task title', async () => {
  const { response, data } = await request('/', {
    method: 'POST',
    body: { project: String(projectA) },
  });
  assert.equal(response.status, 400);
  assert.equal(data.message, 'Task title is required');
});

test('rejects an invalid project ID', async () => {
  const { response, data } = await request('/', {
    method: 'POST',
    body: { title: 'Invalid project', project: 'bad-id' },
  });
  assert.equal(response.status, 400);
  assert.equal(data.message, 'Invalid project ID');
});

test('rejects creating a task under another user project', async () => {
  const { response, data } = await request('/', {
    method: 'POST',
    body: { title: 'Foreign project task', project: String(projectB) },
  });
  assert.equal(response.status, 404);
  assert.equal(data.message, 'Project not found');
  assert.equal(tasks.length, 1);
});

test('retrieves only the authenticated user tasks', async () => {
  await FakeTask.create({ title: 'Other user task', project: projectB, owner: ownerB });
  const { response, data } = await request('/');
  assert.equal(response.status, 200);
  assert.equal(data.tasks.length, 1);
  assert.equal(data.tasks[0].title, 'Ship API');
});

test('retrieves a single owned task', async () => {
  const task = tasks[0];
  const { response, data } = await request(`/${task._id}`);
  assert.equal(response.status, 200);
  assert.equal(data.task.title, 'Ship API');
});

test('updates task details', async () => {
  const task = tasks[0];
  const { response, data } = await request(`/${task._id}`, {
    method: 'PUT',
    body: { title: 'Ship API v2', status: 'In Progress', priority: 'High' },
  });
  assert.equal(response.status, 200);
  assert.equal(data.task.title, 'Ship API v2');
  assert.equal(data.task.status, 'In Progress');
  assert.equal(data.task.priority, 'High');
});

test('reassigns task only to another owned project', async () => {
  const task = tasks[0];
  const { response, data } = await request(`/${task._id}`, {
    method: 'PUT',
    body: { project: String(projectB) },
  });
  assert.equal(response.status, 404);
  assert.equal(data.message, 'Project not found');
  assert.equal(sameId(task.project, projectA), true);
});

test('deletes an owned task', async () => {
  const task = tasks[0];
  const { response, data } = await request(`/${task._id}`, { method: 'DELETE' });
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(tasks.some((item) => sameId(item._id, task._id)), false);
});

test('rejects invalid task IDs', async () => {
  const { response, data } = await request('/bad-id');
  assert.equal(response.status, 400);
  assert.equal(data.message, 'Invalid task ID');
});

test('returns 404 for a nonexistent task', async () => {
  const { response, data } = await request(`/${new mongoose.Types.ObjectId()}`);
  assert.equal(response.status, 404);
  assert.equal(data.message, 'Task not found');
});

test('prevents reading another user task', async () => {
  const foreignTask = await FakeTask.create({
    title: 'Private task',
    project: projectB,
    owner: ownerB,
  });
  const { response, data } = await request(`/${foreignTask._id}`);
  assert.equal(response.status, 404);
  assert.equal(data.message, 'Task not found');
});

test('prevents updating another user task', async () => {
  const foreignTask = await FakeTask.create({
    title: 'Private update',
    project: projectB,
    owner: ownerB,
  });
  const { response } = await request(`/${foreignTask._id}`, {
    method: 'PUT',
    body: { title: 'Changed by intruder' },
  });
  assert.equal(response.status, 404);
  assert.equal(foreignTask.title, 'Private update');
});

test('prevents deleting another user task', async () => {
  const foreignTask = await FakeTask.create({
    title: 'Private delete',
    project: projectB,
    owner: ownerB,
  });
  const { response } = await request(`/${foreignTask._id}`, { method: 'DELETE' });
  assert.equal(response.status, 404);
  assert.equal(tasks.some((task) => sameId(task._id, foreignTask._id)), true);
});

test('searches task titles case-insensitively', async () => {
  await FakeTask.create({ title: 'Review requirements', project: projectA, owner: ownerA });
  const { response, data } = await request('/?search=REVIEW');
  assert.equal(response.status, 200);
  assert.deepEqual(data.tasks.map((task) => task.title), ['Review requirements']);
});

test('filters tasks by status', async () => {
  await FakeTask.create({
    title: 'Completed item',
    project: projectA,
    owner: ownerA,
    status: 'Completed',
  });
  const { response, data } = await request('/?status=Completed');
  assert.equal(response.status, 200);
  assert.deepEqual(data.tasks.map((task) => task.title), ['Completed item']);
});

test('filters tasks by priority', async () => {
  await FakeTask.create({
    title: 'Low priority item',
    project: projectA,
    owner: ownerA,
    priority: 'Low',
  });
  const { response, data } = await request('/?priority=Low');
  assert.equal(response.status, 200);
  assert.deepEqual(data.tasks.map((task) => task.title), ['Low priority item']);
});

test('filters tasks by project', async () => {
  await FakeTask.create({ title: 'Other owned project', project: new mongoose.Types.ObjectId(), owner: ownerA });
  const { response, data } = await request(`/?project=${projectA}`);
  assert.equal(response.status, 200);
  assert.ok(data.tasks.every((task) => sameId(task.project, projectA)));
});

test('combines search, status, priority, and project filters', async () => {
  await FakeTask.create({
    title: 'Prepare release notes',
    project: projectA,
    owner: ownerA,
    status: 'In Progress',
    priority: 'High',
  });
  await FakeTask.create({
    title: 'Prepare design notes',
    project: projectA,
    owner: ownerA,
    status: 'Pending',
    priority: 'High',
  });
  const { response, data } = await request(
    `/?search=release&status=In%20Progress&priority=High&project=${projectA}`,
  );
  assert.equal(response.status, 200);
  assert.deepEqual(data.tasks.map((task) => task.title), ['Prepare release notes']);
});

test('rejects invalid status and priority filters', async () => {
  const status = await request('/?status=Unknown');
  const priority = await request('/?priority=Urgent');
  assert.equal(status.response.status, 400);
  assert.equal(priority.response.status, 400);
});

test('rejects invalid task status and priority fields', async () => {
  const invalidStatus = await request('/', {
    method: 'POST',
    body: { title: 'Invalid status', project: String(projectA), status: 'Unknown' },
  });
  const invalidPriority = await request('/', {
    method: 'POST',
    body: { title: 'Invalid priority', project: String(projectA), priority: 'Urgent' },
  });
  assert.equal(invalidStatus.response.status, 400);
  assert.equal(invalidPriority.response.status, 400);
});
