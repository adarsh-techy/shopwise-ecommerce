import Logo from '../common/components/Logo.jsx';

export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="auth-wrap">
      <div className="auth-card-split">
        <div className="auth-side">
          <Logo light />
          <div>
            <h2>Shopping that stays <em>simple</em>.</h2>
            <ul>
              <li>A clean, nested catalogue</li>
              <li>Live stock and server-checked prices</li>
              <li>Track every order from pending to delivered</li>
              <li>Cash, UPI or card on delivery</li>
            </ul>
          </div>
          <small>&copy; {new Date().getFullYear()} Shopwise</small>
        </div>
        <div className="auth-main">
          <div className="auth-card">
            <h1>{title}</h1>
            <p className="muted">{subtitle}</p>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
