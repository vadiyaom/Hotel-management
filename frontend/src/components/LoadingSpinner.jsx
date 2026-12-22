import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ label = 'Loading...', fullScreen = false, size = 'md' }) {
  const sizeClass =
    size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-10 w-10' : 'h-6 w-6';

  const content = (
    <div className="flex flex-col items-center justify-center gap-2.5 text-slate-600">
      <Loader2 className={`${sizeClass} animate-spin text-indigo-600`} />
      {label ? <span className="text-sm font-medium">{label}</span> : null}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center">{content}</div>
    );
  }

  return <div className="flex w-full items-center justify-center py-12">{content}</div>;
}
