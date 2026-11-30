import { Link } from 'react-router-dom';

export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="auth">
      <div className="auth-side">
        <Link to="/" className="brand light"><span className="brand-mark">S</span>Shopwise</Link>
        <div>
          <h2>Everything you need, one tidy checkout.</h2>
          <ul>
            <li>Browse a clean, nested catalogue</li>
            <li>Live stock, prices set by the server</li>
            <li>Track every order from pending to delivered</li>
          </ul>
        </div>
        <small>Demo storefront</small>
      </div>
      <div className="auth-main">
        <div className="auth-card">
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
