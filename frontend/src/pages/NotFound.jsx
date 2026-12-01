import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiArrowLeft } from 'react-icons/fi';
import Logo from '../common/components/Logo.jsx';

export default function NotFound({ admin = false, title, message }) {
  const navigate = useNavigate();
  const home = admin ? '/admin' : '/';

  useEffect(() => {
    const previous = document.title;
    const overflow = document.body.style.overflow;
    document.title = `${title || 'Page not found'} · Shopwise`;
    document.body.style.overflow = 'hidden';
    return () => {
      document.title = previous;
      document.body.style.overflow = overflow;
    };
  }, [title]);

  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate(home));

  return (
    <main className="fixed inset-0 z-90 flex flex-col overflow-y-auto bg-white">
      <header className="mx-auto w-full max-w-6xl px-6 py-6 lg:px-8">
        <Logo to={home} />
      </header>

      <section className="flex flex-1 items-center justify-center px-6 py-16 lg:px-8" aria-labelledby="nf-title">
        <div className="max-w-xl text-center">
          <p className="m-0 text-8xl leading-none font-extrabold tracking-tight text-primary sm:text-9xl">404</p>
          <h1 id="nf-title" className="mt-6 mb-0 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
            {title || 'Page not found'}
          </h1>
          <p className="mx-auto mt-5 mb-0 max-w-md text-base leading-7 text-muted">
            {message || 'Sorry, we couldn’t find the page you’re looking for.'}
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <Link to={home} className="btn btn-primary">
              {admin ? 'Back to dashboard' : 'Back to home'}
            </Link>
            <button type="button" onClick={goBack} className="inline-flex items-center gap-1.5 border-0 bg-transparent p-0 text-sm font-semibold text-ink hover:text-primary">
              <FiArrowLeft size={15} aria-hidden /> Go back
            </button>
          </div>
        </div>
      </section>

      <footer className="border-t border-line py-6 text-center text-xs text-muted">
        © {new Date().getFullYear()} Shopwise
      </footer>
    </main>
  );
}
