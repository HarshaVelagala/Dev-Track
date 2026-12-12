const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { after, before, test } = require('node:test');
const { createApp } = require('../app');

process.env.JWT_SECRET = 'project-test-secret-only';

const ownerA = new mongoose.Types.ObjectId();
const ownerB = new mongoose.Types.ObjectId();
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
  static async create(fields) {
    const project = {
      _id: new mongoose.Types.ObjectId(),
      ...fields,
      status: fields.status || 'Active',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    projects.push(project);
    return project;
  }

  static async find({ owner }) {
    return projects.filter((project) => sameId(project.owner, owner));
  }

  static async findOne({ _id, owner }) {
    return projects.find((project) => sameId(project._id, _id)
      && sameId(project.owner, owner)) || null;
  }

  static async findOneAndUpdate({ _id, owner }, updates) {
    const project = projects.find((item) => sameId(item._id, _id)
      && sameId(item.owner, owner));
    if (!project) return null;
    Object.assign(project, updates, { updatedAt: new Date() });
    return project;
  }

  static async findOneAndDelete({ _id, owner }) {
    const index = projects.findIndex((project) => sameId(project._id, _id)
      && sameId(project.owner, owner));
    if (index === -1) return null;
    return projects.splice(index, 1)[0];
  }
}

class FakeTask {
  static async deleteMany({ project, owner }) {
    const remaining = tasks.filter((task) => (
      !sameId(task.project, project) || !sameId(task.owner, owner)
    ));
    const deletedCount = tasks.length - remaining.length;
    tasks.splice(0, tasks.length, ...remaining);
    return { deletedCount };
  }
}

const fakeStartSession = async () => ({
  withTransaction: async (operation) => operation(),
  endSession: async () => {},
});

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
    { _id: ownerA, name: 'Owner A', email: 'a@example.com' },
    { _id: ownerB, name: 'Owner B', email: 'b@example.com' },
  ];
  projects = [];
  tasks = [];
  server = createApp({
    userModel: FakeUser,
    projectModel: FakeProject,
    taskModel: FakeTask,
    startSession: fakeStartSession,
  })
    .listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/projects`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('creates a project for the authenticated owner', async () => {
  const { response, data } = await request('/', {
    method: 'POST',
    body: { name: ' DevTrack ', description: 'Project work' },
  });
  assert.equal(response.status, 201);
  assert.equal(data.success, true);
  assert.equal(data.project.name, 'DevTrack');
  assert.equal(data.project.status, 'Active');
  assert.equal(sameId(data.project.owner, ownerA), true);
});

test('rejects a missing project name', async () => {
  const { response, data } = await request('/', {
    method: 'POST',
    body: { description: 'No name' },
  });
  assert.equal(response.status, 400);
  assert.equal(data.success, false);
  assert.equal(projects.length, 1);
});

test('retrieves only the authenticated user projects', async () => {
  await FakeProject.create({ name: 'Other project', owner: ownerB });
  const { response, data } = await request('/');
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.projects.length, 1);
  assert.equal(data.projects[0].name, 'DevTrack');
});

test('retrieves a single owned project', async () => {
  const project = projects[0];
  const { response, data } = await request(`/${project._id}`);
  assert.equal(response.status, 200);
  assert.equal(data.project.name, 'DevTrack');
});

test('updates an owned project', async () => {
  const project = projects[0];
  const { response, data } = await request(`/${project._id}`, {
    method: 'PUT',
    body: { status: 'Completed', description: 'Finished' },
  });
  assert.equal(response.status, 200);
  assert.equal(data.project.status, 'Completed');
  assert.equal(data.project.description, 'Finished');
});

test('deletes an owned project', async () => {
  const project = await FakeProject.create({ name: 'Project with tasks', owner: ownerA });
  const ownedTask = { _id: new mongoose.Types.ObjectId(), project: project._id, owner: ownerA };
  const foreignTask = { _id: new mongoose.Types.ObjectId(), project: project._id, owner: ownerB };
  tasks.push(ownedTask, foreignTask);

  const { response, data } = await request(`/${project._id}`, { method: 'DELETE' });
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(projects.some((item) => sameId(item._id, project._id)), false);
  assert.equal(tasks.some((task) => sameId(task._id, ownedTask._id)), false);
  assert.equal(tasks.some((task) => sameId(task._id, foreignTask._id)), true);
});

test('rejects invalid project IDs', async () => {
  const { response, data } = await request('/not-an-object-id');
  assert.equal(response.status, 400);
  assert.equal(data.message, 'Invalid project ID');
});

test('returns 404 for a valid but nonexistent project ID', async () => {
  const { response, data } = await request(`/${new mongoose.Types.ObjectId()}`);
  assert.equal(response.status, 404);
  assert.equal(data.message, 'Project not found');
});

test('does not allow reading another user project', async () => {
  const foreignProject = await FakeProject.create({ name: 'Private project', owner: ownerB });
  const { response, data } = await request(`/${foreignProject._id}`);
  assert.equal(response.status, 404);
  assert.equal(data.message, 'Project not found');
});

test('does not allow updating or deleting another user project', async () => {
  const foreignProject = await FakeProject.create({ name: 'Protected project', owner: ownerB });
  const foreignTask = {
    _id: new mongoose.Types.ObjectId(),
    project: foreignProject._id,
    owner: ownerB,
  };
  tasks.push(foreignTask);
  const update = await request(`/${foreignProject._id}`, {
    method: 'PUT',
    body: { name: 'Changed by intruder' },
  });
  const remove = await request(`/${foreignProject._id}`, { method: 'DELETE' });
  assert.equal(update.response.status, 404);
  assert.equal(remove.response.status, 404);
  assert.equal(foreignProject.name, 'Protected project');
  assert.equal(projects.some((project) => sameId(project._id, foreignProject._id)), true);
  assert.equal(tasks.some((task) => sameId(task._id, foreignTask._id)), true);
});
