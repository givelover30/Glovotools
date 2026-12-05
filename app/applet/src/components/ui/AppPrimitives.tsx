import React from 'react';

export const UiButton: React.FC<{
  variant?: 'primary' | 'secondary' | 'outline';
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
  type?: 'button' | 'submit' | 'reset';
}> = ({ variant = 'primary', onClick, children, className = '', type = 'button' }) => {
  const base = 'px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer inline-flex items-center justify-center gap-2';
  const styles =
    variant === 'primary'
      ? 'bg-purple-600 hover:bg-purple-700 text-white shadow-sm'
      : variant === 'secondary'
      ? 'bg-surface-secondary text-text-primary hover:bg-surface-hover border border-border-main'
      : 'border border-border-main text-text-secondary hover:text-text-primary hover:bg-surface-hover';

  return (
    <button type={type} onClick={onClick} className={`${base} ${styles} ${className}`}>
      {children}
    </button>
  );
};

export const UiEmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => {
  return (
    <div className="text-center py-8 space-y-3">
      <h3 className="text-base font-bold text-text-primary">{title}</h3>
      <p className="text-xs text-text-secondary max-w-sm mx-auto">{description}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
};
