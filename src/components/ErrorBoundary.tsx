import React from 'react';

interface Props {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div style={{
          padding: '2rem',
          margin: '1rem',
          borderTop: '2.5px solid var(--morandi-danger)',
          background: 'white',
          borderRadius: '6px'
        }}>
          <p style={{ fontWeight: 600, color: 'var(--morandi-text-primary)', marginBottom: '0.4rem' }}>
            页面渲染出错
          </p>
          <p style={{ fontSize: '0.82rem', color: 'var(--morandi-text-muted)', marginBottom: '1rem' }}>
            {this.state.error?.message}
          </p>
          <button
            onClick={() => this.setState({ hasError: false, error: null })}
            style={{
              padding: '0.3rem 0.75rem',
              border: '1px solid var(--morandi-beige)',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '0.82rem',
              background: 'white',
              color: 'var(--morandi-text-primary)'
            }}
          >
            重试
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
