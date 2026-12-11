const styles = {
  projects: 'stat-icon-violet',
  tasks: 'stat-icon-blue',
  pending: 'stat-icon-amber',
  progress: 'stat-icon-green',
  completed: 'stat-icon-rose',
}

export default function StatCard({ label, value, icon, tone }) {
  return (
    <article className="stat-card">
      <span className={`stat-icon ${styles[tone] || ''}`} aria-hidden="true">{icon}</span>
      <div className="stat-copy">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </article>
  )
}
