import { AlertCircle, RefreshCw, Sparkles } from 'lucide-react';

/**
 * Accessible skeleton loader for smooth loading states.
 */
export function SkeletonLoader({ rows = 3 }: { rows?: number }) {
  return (
    <div className="card" role="status" aria-label="Loading content">
      <div className="skeleton-line" style={{ width: '42%', height: 22, marginBottom: 14 }} />
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="skeleton-line"
          style={{
            width: idx === rows - 1 ? '68%' : '100%',
            height: 16,
            marginBottom: idx === rows - 1 ? 0 : 10,
          }}
        />
      ))}
    </div>
  );
}

/**
 * Warm, non-intimidating empty state card.
 */
export function FriendlyEmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="glass-panel" style={{ padding: '1.15rem', textAlign: 'left' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, color: 'var(--brand-primary)' }}>
        <Sparkles size={18} aria-hidden="true" />
        <span>{title}</span>
      </div>
      <p className="muted" style={{ margin: '0.35rem 0 0' }}>
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          className="btn btn-primary"
          style={{ marginTop: '0.75rem' }}
          onClick={onAction}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

/**
 * Clear error notice with one-tap Retry recovery.
 */
export function RetryErrorState({
  message,
  retryLabel = 'Try Again',
  onRetry,
}: {
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="alert-danger" role="alert">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
        <AlertCircle size={20} aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          className="btn btn-outline"
          style={{ marginTop: '0.65rem' }}
          onClick={onRetry}
        >
          <RefreshCw size={16} aria-hidden="true" />
          <span>{retryLabel}</span>
        </button>
      )}
    </div>
  );
}

