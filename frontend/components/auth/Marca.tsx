export default function Marca() {
  return (
    <div className="marca">
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
        <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M16 2v28M2 16h28" stroke="currentColor" strokeWidth="2" />
        <circle cx="16" cy="16" r="5" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
      <span>Kancha</span>
    </div>
  );
}
