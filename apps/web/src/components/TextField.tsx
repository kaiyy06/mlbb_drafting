import { useEffect, useState } from 'react';

interface TextFieldProps {
  label: string;
  /** The value currently stored on the server. */
  value: string;
  maxLength: number;
  placeholder?: string;
  required?: boolean;
  className?: string;
  /** Called on blur or Enter when the trimmed value changed. */
  onCommit: (value: string) => void;
}

/**
 * Text input that edits locally and sends one update when the admin leaves the
 * field, instead of one per keystroke.
 */
export function TextField({ label, value, maxLength, placeholder, required, className, onCommit }: TextFieldProps) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  const commit = () => {
    const trimmed = draft.trim();
    if (required && trimmed === '') {
      setDraft(value);
      return;
    }
    if (trimmed !== value) onCommit(trimmed);
  };

  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <input
        className={`input${className ? ` ${className}` : ''}`}
        value={draft}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
          if (event.key === 'Escape') {
            setDraft(value);
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}
