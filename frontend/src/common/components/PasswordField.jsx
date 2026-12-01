import { useState } from 'react';

export default function PasswordField({ label = 'Password', value, onChange, hint, ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <label className="field">
      <span>{label}</span>
      <div className="relative">
        <input className="pr-[62px]" type={show ? 'text' : 'password'} value={value} onChange={onChange} {...rest} />
        <button type="button" className="absolute top-1/2 right-2 -translate-y-1/2 bg-transparent px-1.5 py-1 text-[13px] font-semibold text-primary" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
          {show ? 'Hide' : 'Show'}
        </button>
      </div>
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );
}
