export default function ChipGroup({ legend, name, value, options, onChange }) {
  return (
    <fieldset className="chip-group">
      <legend>{legend}</legend>
      <div className="chips">
        {options.map(([id, label]) => (
          <label key={id} className="radio-chip">
            <input type="radio" name={name} checked={String(value) === String(id)} onChange={() => onChange(id)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
