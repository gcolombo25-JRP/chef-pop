import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ChefPop] UI error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="exited-screen">
          <div className="exited-card">
            <div className="exited-emoji">🍳</div>
            <h2 className="exited-title">화면을 새로 불러옵니다</h2>
            <p className="exited-desc">
              일시적인 렌더링 오류 또는 새 버전 업데이트가 감지되었습니다.
            </p>
            <button
              type="button"
              className="btn-primary btn-cta-main"
              onClick={() => window.location.reload()}
            >
              🔄 다시 열기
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
  </StrictMode>,
);
