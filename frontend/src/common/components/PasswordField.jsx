import { useState } from 'react';

export default function PasswordField({ label = 'Password', value, onChange, hint, ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <label className="field">
      <span>{label}</span>
      <div className="pw-wrap">
        <input type={show ? 'text' : 'password'} value={value} onChange={onChange} {...rest} />
        <button type="button" className="pw-toggle" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
          {show ? 'Hide' : 'Show'}
        </button>
      </div>
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );
}
