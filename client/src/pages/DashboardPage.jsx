import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingState from '../components/LoadingState'
import ProjectCard from '../components/ProjectCard'
import StatCard from '../components/StatCard'
import TaskCard from '../components/TaskCard'
import { useAuth } from '../context/useAuth'
import { getApiError } from '../services/api'
import { getProjects } from '../services/projectApi'
import { getTasks } from '../services/taskApi'

export default function DashboardPage() {
  const { user } = useAuth()
  const [projects, setProjects] = useState([])
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [projectResult, taskResult] = await Promise.all([getProjects(), getTasks()])
      setProjects(projectResult.projects)
      setTasks(taskResult.tasks)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([getProjects(), getTasks()])
      .then(([projectResult, taskResult]) => {
        if (active) {
          setProjects(projectResult.projects)
          setTasks(taskResult.tasks)
        }
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const counts = [
    { label: 'Total Projects', value: projects.length, icon: '◇', tone: 'projects' },
    { label: 'Total Tasks', value: tasks.length, icon: '▤', tone: 'tasks' },
    { label: 'Pending Tasks', value: tasks.filter((task) => task.status === 'Pending').length, icon: '◷', tone: 'pending' },
    { label: 'In Progress', value: tasks.filter((task) => task.status === 'In Progress').length, icon: '↗', tone: 'progress' },
    { label: 'Completed', value: tasks.filter((task) => task.status === 'Completed').length, icon: '✓', tone: 'completed' },
  ]

  return (
    <div className="page-content">
      <header className="welcome-header">
        <div>
          <p className="eyebrow">YOUR WORKSPACE</p>
          <h1>Good to see you, {user?.name?.split(' ')[0] || 'there'} <span aria-hidden="true">✦</span></h1>
          <p className="page-subtitle">Here’s a snapshot of what’s happening across your work.</p>
        </div>
        <Link className="button button-primary" to="/tasks?new=1">＋ New task</Link>
      </header>

      <ErrorMessage message={error} onRetry={loadData} />
      {loading ? <LoadingState label="Loading your workspace..." /> : (
        <>
          <section className="stats-grid" aria-label="Workspace statistics">
            {counts.map((stat) => <StatCard key={stat.label} {...stat} />)}
          </section>
          <section className="dashboard-section">
            <div className="section-heading">
              <div><p className="eyebrow">IN THE WORKS</p><h2>Recent projects</h2></div>
              <Link className="text-link" to="/projects">All projects <span aria-hidden="true">→</span></Link>
            </div>
            {projects.length ? (
              <div className="project-grid">
                {projects.slice(0, 3).map((project) => (
                  <ProjectCard key={project._id || project.id} project={project} showActions={false} />
                ))}
              </div>
            ) : <EmptyState title="Your projects start here" message="Create a project to give your tasks a home."
              action={<Link className="button button-secondary" to="/projects">Explore projects</Link>} />}
          </section>
          <section className="dashboard-section">
            <div className="section-heading">
              <div><p className="eyebrow">LATEST UPDATES</p><h2>Recent tasks</h2></div>
              <Link className="text-link" to="/tasks">View task board <span aria-hidden="true">→</span></Link>
            </div>
            {tasks.length ? (
              <div className="recent-task-grid">
                {tasks.slice(0, 3).map((task) => (
                  <TaskCard key={task._id || task.id} task={task} projects={projects} interactive={false} />
                ))}
              </div>
            ) : <EmptyState title="No tasks yet" message="Add your first task and start making progress."
              action={<Link className="button button-primary" to="/tasks?new=1">Create a task</Link>} />}
          </section>
        </>
      )}
    </div>
  )
}
