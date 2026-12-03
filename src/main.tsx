import React from 'react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Error inesperado' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#131110] text-[#FAF7F2] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-[#1C1917] border border-amber-500/30 p-6 text-center space-y-4">
            <h1 className="text-lg font-bold">Recargando La Botera…</h1>
            <p className="text-xs text-stone-400">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                localStorage.clear();
                window.location.reload();
              }}
              className="w-full py-3 rounded-2xl bg-amber-400 text-stone-950 font-bold text-xs cursor-pointer"
            >
              Restablecer y entrar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>
);

// Clean up any stale service workers so updates and live maps are always fresh
if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => {
      regs.forEach((reg) => reg.update().catch(() => {}));
    })
    .catch(() => {});
}
