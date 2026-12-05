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
    console.error('[Studio] This view stopped:', error);
  }

  private handleRetry = () => {
    this.setState({ error: null });
  };

  render() {
    if (!this.state.error) {
      return this.props.children;
    }

    const label = this.props.label ? this.props.label.replace(/-/g, ' ') : 'this desk';

    return (
      <div className="p-6 sm:p-8 max-w-3xl" role="alert">
        <div className="bg-white rounded-2xl border border-stone-200 p-8 shadow-2xs">
          <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#1C1917]/40">
            Hook &amp; Chain · Studio
          </p>
          <h3 className="mt-2 font-serif text-2xl text-[#1C1917]">This desk needs a moment</h3>
          <p className="mt-3 text-sm text-stone-600 leading-relaxed max-w-xl">
            {label.charAt(0).toUpperCase() + label.slice(1)} ran into a problem and stopped.
            The rest of the studio is still open. You can try this view again, or choose another desk from the side.
          </p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="mt-6 min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl bg-[#1C1917] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#008080] transition-colors"
          >
            Try this view again
          </button>
        </div>
      </div>
    );
  }
}
