import { useEffect, useRef } from "react";

export default function Checkbox({
  id,
  name,
  label,
  checked = false,
  onChange,
  disabled = false,
  indeterminate = false,
  required = false,
  invalid = false,
  describedBy,
  className = "",
}) {
  const inputRef = useRef(null);
  useEffect(() => {
    if (inputRef.current) inputRef.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <label
      htmlFor={id}
      className={`
        flex items-center gap-3
        min-h-touch
        text-sm
        ${
          disabled
            ? "text-text-secondary cursor-not-allowed"
            : "text-text-primary cursor-pointer"
        }
        ${className}
      `}
    >
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="checkbox"
        checked={Boolean(checked)}
        disabled={disabled}
        onChange={onChange}
        required={required}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-checked={indeterminate ? "mixed" : undefined}
        className={`size-[18px] accent-text-primary border border-border-strong ${
          disabled ? "cursor-not-allowed" : "cursor-pointer"
        }`}
      />

      <span>{label}</span>
    </label>
  );
}