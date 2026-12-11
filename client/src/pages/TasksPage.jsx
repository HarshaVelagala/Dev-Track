import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import FormModal from '../components/FormModal'
import LoadingState from '../components/LoadingState'
import TaskCard from '../components/TaskCard'
import { getApiError } from '../services/api'
import { getProjects } from '../services/projectApi'
import { createTask, deleteTask, getTasks, updateTask } from '../services/taskApi'

const statusColumns = ['Pending', 'In Progress', 'Completed']

export default function TasksPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [projects, setProjects] = useState([])
  const [tasks, setTasks] = useState([])
  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    status: searchParams.get('status') || '',
    priority: searchParams.get('priority') || '',
    project: searchParams.get('project') || '',
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalTask, setModalTask] = useState(null)
  const [modalOpen, setModalOpen] = useState(() => searchParams.get('new') === '1')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value))
      const [taskResult, projectResult] = await Promise.all([getTasks(params), getProjects()])
      setTasks(taskResult.tasks)
      setProjects(projectResult.projects)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    let active = true
    const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value))
    Promise.all([getTasks(params), getProjects()])
      .then(([taskResult, projectResult]) => {
        if (active) {
          setTasks(taskResult.tasks)
          setProjects(projectResult.projects)
        }
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [filters])

  useEffect(() => {
    const query = Object.fromEntries(Object.entries(filters).filter(([, value]) => value))
    setSearchParams(query, { replace: true })
  }, [filters, setSearchParams])

  const taskFields = useMemo(() => [
    { name: 'title', label: 'Task title', required: true, placeholder: 'What needs to be done?' },
    { name: 'description', label: 'Description', type: 'textarea', placeholder: 'Add a few details...' },
    { name: 'project', label: 'Project', type: 'select', required: true, options: [
      { value: '', label: 'Choose a project' },
      ...projects.map((project) => ({ value: project._id || project.id, label: project.name })),
    ] },
    { name: 'status', label: 'Status', type: 'select', options: statusColumns.map((value) => ({ value, label: value })) },
    { name: 'priority', label: 'Priority', type: 'select', options: ['Low', 'Medium', 'High'].map((value) => ({ value, label: value })) },
    { name: 'dueDate', label: 'Due date', type: 'date' },
  ], [projects])

  const openCreate = () => {
    setModalTask(null)
    setModalOpen(true)
  }
  const openEdit = (task) => {
    setModalTask({
      ...task,
      project: typeof task.project === 'object' ? task.project._id : task.project,
      dueDate: task.dueDate?.slice(0, 10) || '',
    })
    setModalOpen(true)
  }

  const saveTask = async (values) => {
    const payload = { ...values, dueDate: values.dueDate || null }
    if (modalTask) await updateTask(modalTask._id || modalTask.id, payload)
    else await createTask(payload)
    await loadData()
  }

  const removeTask = async (task) => {
    if (!window.confirm(`Delete "${task.title}"?`)) return
    try {
      await deleteTask(task._id || task.id)
      await loadData()
    } catch (requestError) {
      setError(getApiError(requestError))
    }
  }

  const changeStatus = async (task, status) => {
    try {
      await updateTask(task._id || task.id, { status })
      await loadData()
    } catch (requestError) {
      setError(getApiError(requestError))
    }
  }

  return (
    <div className="page-content">
      <header className="page-header">
        <div><p className="eyebrow">MAKE PROGRESS</p><h1>My Tasks</h1>
          <p className="page-subtitle">A clear view of what’s next, in progress, and done.</p></div>
        <button type="button" className="button button-primary" onClick={openCreate}>＋ New task</button>
      </header>
      <section className="filter-toolbar" aria-label="Task filters">
        <label className="search-field">
          <span aria-hidden="true">⌕</span>
          <input type="search" value={filters.search} placeholder="Search tasks..."
            onChange={(event) => setFilters({ ...filters, search: event.target.value })} />
        </label>
        <select aria-label="Filter by status" value={filters.status}
          onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
          <option value="">All statuses</option>
          {statusColumns.map((status) => <option key={status}>{status}</option>)}
        </select>
        <select aria-label="Filter by priority" value={filters.priority}
          onChange={(event) => setFilters({ ...filters, priority: event.target.value })}>
          <option value="">All priorities</option>
          {['Low', 'Medium', 'High'].map((priority) => <option key={priority}>{priority}</option>)}
        </select>
        <select aria-label="Filter by project" value={filters.project}
          onChange={(event) => setFilters({ ...filters, project: event.target.value })}>
          <option value="">All projects</option>
          {projects.map((project) => <option key={project._id || project.id} value={project._id || project.id}>{project.name}</option>)}
        </select>
      </section>
      <ErrorMessage message={error} onRetry={loadData} />
      {loading ? <LoadingState label="Loading tasks..." /> : projects.length === 0 ? (
        <EmptyState title="Create a project first" message="Tasks need a project to belong to."
          action={<Link className="button button-primary" to="/projects">Go to projects</Link>} />
      ) : tasks.length === 0 ? (
        <EmptyState title="Nothing matches just yet" message="Try adjusting your filters or add a new task."
          action={<button type="button" className="button button-primary" onClick={openCreate}>Create a task</button>} />
      ) : (
        <div className="kanban-board">
          {statusColumns.map((status) => {
            const columnTasks = tasks.filter((task) => task.status === status)
            return (
              <section key={status} className={`kanban-column column-${status.toLowerCase().replaceAll(' ', '-')}`}>
                <header className="column-heading">
                  <div><span className="column-dot" /><h2>{status}</h2></div>
                  <span className="column-count">{columnTasks.length}</span>
                </header>
                <div className="column-tasks">
                  {columnTasks.length ? columnTasks.map((task) => (
                    <TaskCard key={task._id || task.id} task={task} projects={projects}
                      onEdit={openEdit} onDelete={removeTask} onStatusChange={changeStatus} />
                  )) : <p className="column-empty">No tasks here</p>}
                </div>
              </section>
            )
          })}
        </div>
      )}
      {modalOpen && <FormModal key={modalTask?._id || modalTask?.id || 'new-task'}
        title={modalTask ? 'Edit task' : 'Create a task'} fields={taskFields}
        initialValues={modalTask || {
          title: '', description: '', project: filters.project || '',
          status: filters.status || 'Pending', priority: filters.priority || 'Medium', dueDate: '',
        }}
        submitLabel={modalTask ? 'Save changes' : 'Create task'}
        onSubmit={saveTask} onClose={() => setModalOpen(false)} />}
    </div>
  )
}
