import { Link } from 'react-router-dom'

export default function ProjectCard({ project, onEdit, onDelete, showActions = true }) {
  return (
    <article className="project-card">
      <div className="project-card-top">
        <span className={`project-status status-${project.status?.toLowerCase().replaceAll(' ', '-')}`}>
          {project.status}
        </span>
        {showActions && <div className="card-actions">
          <button type="button" className="icon-button" onClick={() => onEdit(project)} aria-label={`Edit ${project.name}`}>✎</button>
          <button type="button" className="icon-button danger" onClick={() => onDelete(project)} aria-label={`Delete ${project.name}`}>×</button>
        </div>}
      </div>
      <Link to={`/projects/${project._id || project.id}`} className="project-title-link">
        <h3>{project.name}</h3>
      </Link>
      <p className="project-description">{project.description || 'No description provided.'}</p>
      <div className="project-card-bottom">
        <span>{project.dueDate ? `Due ${new Date(project.dueDate).toLocaleDateString()}` : 'No due date'}</span>
        <Link to={`/projects/${project._id || project.id}`} className="arrow-link" aria-label={`Open ${project.name}`}>→</Link>
      </div>
    </article>
  )
}
