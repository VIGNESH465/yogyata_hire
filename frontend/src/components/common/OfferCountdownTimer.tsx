import { useEffect, useState } from 'react';
import { Clock, AlertTriangle } from 'lucide-react';

interface OfferCountdownTimerProps {
  expiresAt: string;
  onExpire?: () => void;
}

export function OfferCountdownTimer({ expiresAt, onExpire }: OfferCountdownTimerProps) {
  const [remainingMs, setRemainingMs] = useState<number>(() => Math.max(0, new Date(expiresAt).getTime() - Date.now()));

  useEffect(() => {
    const target = new Date(expiresAt).getTime();
    let expiredNotified = false;
    const tick = () => {
      const diff = Math.max(0, target - Date.now());
      setRemainingMs(diff);
      if (diff === 0 && !expiredNotified) {
        expiredNotified = true;
        onExpire?.();
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt, onExpire]);

  const totalSeconds = Math.floor(remainingMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  if (totalSeconds <= 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700">
        <AlertTriangle className="h-3.5 w-3.5" />
        Offer window expired
      </span>
    );
  }

  const isUrgent = hours < 2;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-bold ${
        isUrgent
          ? 'border border-rose-200 bg-rose-50 text-rose-700'
          : 'border border-amber-200 bg-amber-50 text-amber-800'
      }`}
    >
      <Clock className="h-3.5 w-3.5" />
      {pad(hours)}:{pad(minutes)}:{pad(seconds)} left to accept
    </span>
  );
}
