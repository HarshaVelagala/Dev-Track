const taskId = (task) => task._id || task.id

export default function TaskCard({
  task, projects, onEdit, onDelete, onStatusChange, interactive = true,
}) {
  const projectId = typeof task.project === 'object'
    ? task.project._id || task.project.id
    : task.project
  const project = projects.find((item) => String(item._id || item.id) === String(projectId))

  return (
    <article className={`task-card task-${task.status?.toLowerCase().replaceAll(' ', '-')}`}>
      <div className="task-card-heading">
        <span className={`priority-label priority-${task.priority?.toLowerCase()}`}>{task.priority}</span>
        {interactive && <div className="card-actions">
          <button type="button" className="icon-button" onClick={() => onEdit(task)} aria-label={`Edit ${task.title}`}>✎</button>
          <button type="button" className="icon-button danger" onClick={() => onDelete(task)} aria-label={`Delete ${task.title}`}>×</button>
        </div>}
      </div>
      <h3>{task.title}</h3>
      {task.description && <p className="task-description">{task.description}</p>}
      <div className="task-meta">
        <span className="task-project">{project?.name || 'Project'}</span>
        {task.dueDate && <time dateTime={task.dueDate}>Due {new Date(task.dueDate).toLocaleDateString()}</time>}
      </div>
      {interactive && <label className="task-status-control">
        <span className="sr-only">Task status</span>
        <select value={task.status} onChange={(event) => onStatusChange(task, event.target.value)}>
          <option>Pending</option><option>In Progress</option><option>Completed</option>
        </select>
      </label>}
      <span className="sr-only">Task ID {taskId(task)}</span>
    </article>
  )
}
