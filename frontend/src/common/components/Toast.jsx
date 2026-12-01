import { FiAlertCircle, FiAlertTriangle, FiCheck, FiInfo, FiX } from 'react-icons/fi';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { errMsg } from '../utils/format';
import { cn } from '../utils/cn';

const ToastContext = createContext(null);

const DURATION = { success: 3000, info: 3000, warning: 5000, error: 6000 };
const ICON = { success: <FiCheck size={14} strokeWidth={3} />, error: <FiAlertCircle size={14} strokeWidth={3} />, warning: <FiAlertTriangle size={14} strokeWidth={3} />, info: <FiInfo size={14} strokeWidth={3} />, loading: null };
const TONE = {
  success: { box: 'border-green-200 border-l-green-600 bg-green-50', icon: 'bg-green-600', title: 'text-green-900', text: 'text-green-800', close: 'text-green-700/60 hover:text-green-900' },
  error: { box: 'border-red-200 border-l-red-600 bg-red-50', icon: 'bg-red-600', title: 'text-red-900', text: 'text-red-800', close: 'text-red-700/60 hover:text-red-900' },
  warning: { box: 'border-amber-300 border-l-amber-500 bg-amber-50', icon: 'bg-amber-500', title: 'text-amber-900', text: 'text-amber-800', close: 'text-amber-700/60 hover:text-amber-900' },
  info: { box: 'border-indigo-200 border-l-primary bg-indigo-50', icon: 'bg-primary', title: 'text-indigo-900', text: 'text-indigo-800', close: 'text-indigo-700/60 hover:text-indigo-900' },
  loading: { box: 'border-line border-l-primary bg-white', icon: 'bg-transparent', title: 'text-ink', text: 'text-muted', close: '' },
};
const TITLE = { success: 'Done', error: 'Something went wrong', warning: 'Heads up', info: 'Note', loading: 'Please wait' };

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);
  const timers = useRef({});

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current[id]);
    delete timers.current[id];
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const schedule = useCallback(
    (id, type) => {
      clearTimeout(timers.current[id]);
      if (type !== 'loading') timers.current[id] = setTimeout(() => dismiss(id), DURATION[type]);
    },
    [dismiss]
  );

  const show = useCallback(
    (type, message, title) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-4), { id, type, message, title }]);
      schedule(id, type);
      return id;
    },
    [schedule]
  );

  const update = useCallback(
    (id, type, message) => {
      setToasts((list) => list.map((t) => (t.id === id ? { ...t, type, message, title: undefined } : t)));
      schedule(id, type);
    },
    [schedule]
  );

  const api = useMemo(() => {
    const t = {
      success: (m, title) => show('success', m, title),
      error: (m, title) => show('error', errMsg(m), title),
      warning: (m, title) => show('warning', m, title),
      info: (m, title) => show('info', m, title),
      dismiss,
      async promise(work, { loading, success, error }) {
        const id = show('loading', loading);
        try {
          const result = await work;
          update(id, 'success', typeof success === 'function' ? success(result) : success);
          return result;
        } catch (e) {
          update(id, 'error', error ? `${error}: ${errMsg(e)}` : errMsg(e));
          throw e;
        }
      },
    };
    return t;
  }, [show, update, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed top-[18px] right-[18px] z-100 grid w-[min(380px,calc(100vw-32px))] gap-2.5 max-sm:top-auto max-sm:right-4 max-sm:bottom-4" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cn('pointer-events-auto flex animate-pop-in items-start gap-3 rounded-xl border border-l-4 px-3.5 py-3 shadow-[0_14px_36px_rgba(15,23,42,0.16)]', TONE[t.type].box)} role={t.type === 'error' ? 'alert' : 'status'}>
            <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-[13px] font-extrabold text-white', TONE[t.type].icon)} aria-hidden="true">{t.type === 'loading' ? <span className="size-[18px] animate-spin rounded-full border-[2.5px] border-primary-soft border-t-primary [animation-duration:0.7s]" /> : ICON[t.type]}</span>
            <div className="min-w-0 flex-1">
              <strong className={cn('block text-sm', TONE[t.type].title)}>{t.title || TITLE[t.type]}</strong>
              <span className={cn('block text-[13px] wrap-anywhere', TONE[t.type].text)}>{t.message}</span>
            </div>
            {t.type !== 'loading' && (
              <button className={cn('shrink-0 border-0 bg-transparent p-1 text-xs', TONE[t.type].close)} onClick={() => dismiss(t.id)} aria-label="Dismiss"><FiX size={14} /></button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
