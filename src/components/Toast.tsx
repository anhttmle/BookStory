import { Check } from 'lucide-react';

export function Toast({ message, toastKey }: { message: string; toastKey: number }) {
  return (
    <div className="toast" role="status" aria-live="polite" key={toastKey}>
      <span className="toast__icon">
        <Check size={13} strokeWidth={3} />
      </span>
      <span>{message}</span>
    </div>
  );
}
