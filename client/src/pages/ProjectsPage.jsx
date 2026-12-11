import { useCallback, useEffect, useState } from 'react'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import FormModal from '../components/FormModal'
import LoadingState from '../components/LoadingState'
import ProjectCard from '../components/ProjectCard'
import { getApiError } from '../services/api'
import { createProject, deleteProject, getProjects, updateProject } from '../services/projectApi'

const projectFields = [
  { name: 'name', label: 'Project name', required: true, placeholder: 'e.g. Website redesign' },
  { name: 'description', label: 'Description', type: 'textarea', placeholder: 'What are you building?' },
  { name: 'status', label: 'Status', type: 'select', options: [
    { value: 'Active', label: 'Active' },
    { value: 'Completed', label: 'Completed' },
    { value: 'On Hold', label: 'On Hold' },
  ] },
  { name: 'startDate', label: 'Start date', type: 'date' },
  { name: 'dueDate', label: 'Due date', type: 'date' },
]

const projectFormValues = (project) => ({
  ...project,
  startDate: project.startDate?.slice(0, 10) || '',
  dueDate: project.dueDate?.slice(0, 10) || '',
})

export default function ProjectsPage() {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalProject, setModalProject] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)

  const loadProjects = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setProjects((await getProjects()).projects)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    getProjects()
      .then(({ projects: result }) => {
        if (active) setProjects(result)
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const saveProject = async (values) => {
    const payload = {
      ...values,
      startDate: values.startDate || null,
      dueDate: values.dueDate || null,
    }
    if (modalProject) await updateProject(modalProject._id || modalProject.id, payload)
    else await createProject(payload)
    await loadProjects()
  }

  const removeProject = async (project) => {
    if (!window.confirm(`Delete "${project.name}"?`)) return
    try {
      await deleteProject(project._id || project.id)
      await loadProjects()
    } catch (requestError) {
      setError(getApiError(requestError))
    }
  }

  const openCreate = () => {
    setModalProject(null)
    setModalOpen(true)
  }
  const openEdit = (project) => {
    setModalProject(project)
    setModalOpen(true)
  }

  return (
    <div className="page-content">
      <header className="page-header">
        <div><p className="eyebrow">ORGANIZE YOUR WORK</p><h1>Projects</h1>
          <p className="page-subtitle">Keep goals, timelines, and tasks together.</p></div>
        <button type="button" className="button button-primary" onClick={openCreate}>＋ New project</button>
      </header>
      <ErrorMessage message={error} onRetry={loadProjects} />
      {loading ? <LoadingState label="Loading projects..." /> : projects.length ? (
        <div className="project-grid project-grid-large">
          {projects.map((project) => (
            <ProjectCard key={project._id || project.id} project={project}
              onEdit={openEdit} onDelete={removeProject} />
          ))}
        </div>
      ) : <EmptyState title="No projects yet" message="Create a project to organize your work and track progress."
        action={<button type="button" className="button button-primary" onClick={openCreate}>Create a project</button>} />}
      {modalOpen && <FormModal key={modalProject?._id || modalProject?.id || 'new-project'}
        title={modalProject ? 'Edit project' : 'Create a project'} fields={projectFields}
        initialValues={modalProject
          ? projectFormValues(modalProject)
          : { name: '', description: '', status: 'Active', startDate: '', dueDate: '' }}
        submitLabel={modalProject ? 'Save changes' : 'Create project'}
        onSubmit={saveProject} onClose={() => setModalOpen(false)} />}
    </div>
  )
}
