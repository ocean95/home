export default function Chips({ label, options, value, onChange }) {
  return (
    <div className="chip-row">
      <span className="chip-label" id={`label-${label}`}>{label}</span>
      <div className="chips" role="group" aria-labelledby={`label-${label}`}>
        {options.map((o) => (
          <button key={o} type="button" className="chip" aria-pressed={o === value} onClick={() => onChange(o)}>
            {o}
          </button>
        ))}
      </div>
    </div>
  )
}
