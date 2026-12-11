import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingState from '../components/LoadingState'
import TaskCard from '../components/TaskCard'
import { getApiError } from '../services/api'
import { getProject } from '../services/projectApi'
import { getTasks } from '../services/taskApi'

export default function ProjectDetailPage() {
  const { id } = useParams()
  const [project, setProject] = useState(null)
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadProject = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [projectResult, taskResult] = await Promise.all([
        getProject(id),
        getTasks({ project: id }),
      ])
      setProject(projectResult.project)
      setTasks(taskResult.tasks)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    let active = true
    Promise.all([getProject(id), getTasks({ project: id })])
      .then(([projectResult, taskResult]) => {
        if (active) {
          setProject(projectResult.project)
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
  }, [id])

  return (
    <div className="page-content">
      <Link to="/projects" className="back-link">← All projects</Link>
      <ErrorMessage message={error} onRetry={loadProject} />
      {loading ? <LoadingState label="Loading project..." /> : project && (
        <>
          <header className="detail-header">
            <div>
              <p className="eyebrow">PROJECT OVERVIEW</p>
              <h1>{project.name}</h1>
              <p className="page-subtitle">{project.description || 'No description provided.'}</p>
              <span className={`project-status status-${project.status?.toLowerCase().replaceAll(' ', '-')}`}>{project.status}</span>
            </div>
            <Link className="button button-primary" to={`/tasks?project=${id}`}>View project tasks</Link>
          </header>
          <section className="dashboard-section">
            <div className="section-heading"><div><p className="eyebrow">PROJECT WORK</p><h2>Tasks</h2></div></div>
            {tasks.length ? (
              <div className="recent-task-grid">
                {tasks.map((task) => <TaskCard key={task._id || task.id} task={task}
                  projects={[project]} interactive={false} />)}
              </div>
            ) : <EmptyState title="No tasks in this project" message="Add tasks from the task board and assign them here."
              action={<Link className="button button-primary" to={`/tasks?project=${id}&new=1`}>Create a task</Link>} />}
          </section>
        </>
      )}
    </div>
  )
}
