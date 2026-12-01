import Logo from '../common/components/Logo.jsx';

const TICK = "before:mr-3 before:inline-grid before:size-[22px] before:place-items-center before:rounded-full before:bg-white/15 before:text-xs before:text-white before:content-['✓']";

export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="grid place-items-center pt-[18px] pb-2">
      <div className="grid w-full max-w-[940px] grid-cols-2 overflow-hidden rounded-[22px] border border-line bg-white shadow-[0_20px_50px_rgba(15,23,42,0.1)] max-md:max-w-[460px] max-md:grid-cols-1">
        <div className="flex min-h-[520px] flex-col justify-between bg-[linear-gradient(160deg,#1e1b4b,#4338ca_60%,#7c3aed)] px-10 py-[38px] text-indigo-200 max-md:hidden">
          <Logo light />
          <div>
            <h2 className="mb-[22px] max-w-[400px] text-[30px] leading-[1.2] text-white">Shopping that stays <em className="text-indigo-300 not-italic">simple</em>.</h2>
            <ul className="my-4 grid gap-3 text-base">
              <li className={TICK}>A clean, nested catalogue</li>
              <li className={TICK}>Live stock and server-checked prices</li>
              <li className={TICK}>Track every order from pending to delivered</li>
              <li className={TICK}>Cash, UPI or card on delivery</li>
            </ul>
          </div>
          <small>&copy; {new Date().getFullYear()} Shopwise</small>
        </div>
        <div className="grid place-items-center bg-white px-10 py-[38px] max-md:px-6 max-md:py-[30px]">
          <div className="w-full max-w-[380px]">
            <h1 className="mb-1.5 text-[26px]">{title}</h1>
            <p className="mt-1 mb-0 text-muted">{subtitle}</p>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
