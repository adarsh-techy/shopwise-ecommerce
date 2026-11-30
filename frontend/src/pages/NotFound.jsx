import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="notfound">
      <div className="notfound-code">404</div>
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist or has been moved.</p>
      <div className="notfound-actions">
        <Link to="/" className="btn btn-primary">Back to home</Link>
        <Link to="/cart" className="btn">View cart</Link>
      </div>
    </main>
  );
}
