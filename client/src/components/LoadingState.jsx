export default function LoadingState({ label = 'Loading...' }) {
  return <div className="state-message" role="status"><span className="spinner" />{label}</div>
}
