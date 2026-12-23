import React from 'react';

interface AdminErrorBoundaryProps {
  children: React.ReactNode;
  label?: string;
}

interface AdminErrorBoundaryState {
  error: Error | null;
}

/**
 * Keeps one studio desk from taking down the whole admin workspace.
 * A denied Firestore read or a bad record should show this panel, not a blank page.
 */
export class AdminErrorBoundary extends React.Component<
  AdminErrorBoundaryProps,
  AdminErrorBoundaryState
> {
  state: AdminErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AdminErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('[Studio] This screen stopped:', this.props.label || '', error);
  }

  private handleRetry = () => {
    this.setState({ error: null });
  };

  render() {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <div className="p-6 sm:p-8 max-w-3xl" role="alert">
        <div className="bg-white rounded-2xl border border-stone-200 p-8 shadow-2xs">
          <h3 className="font-serif text-2xl text-[#1C1917]">This screen stopped working</h3>
          <p className="mt-3 text-sm text-stone-600 leading-relaxed max-w-xl">
            Something on this screen ran into a problem. Nothing you saved is lost, and the rest of the admin still
            works. Try again, or pick another screen from the menu.
          </p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="mt-6 min-h-[44px] inline-flex items-center px-5 py-2 rounded-xl bg-[#1C1917] text-white text-sm font-semibold hover:bg-[#7A5D33] transition-colors cursor-pointer"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }
}
