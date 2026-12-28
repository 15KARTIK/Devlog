import React, {useEffect, useState} from 'react';

interface TimeLeft {
  totalSeconds: number;
  formatted: string;
}

function getTimeLeftToday(): TimeLeft {
  const now = new Date();
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0,
  );
  const totalSeconds = Math.max(
    0,
    Math.floor((nextMidnight.getTime() - now.getTime()) / 1000),
  );
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    totalSeconds,
    formatted: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`,
  };
}

export const DayCountdownBox: React.FC = () => {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>(() => getTimeLeftToday());

  useEffect(() => {
    const update = () => setTimeLeft(getTimeLeftToday());
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  const toneClass =
    timeLeft.totalSeconds < 1800
      ? 'text-danger'
      : timeLeft.totalSeconds < 7200
        ? 'text-amber'
        : 'text-ink';

  return (
    <div
      className="pointer-events-none fixed right-4 bottom-4 z-30 select-none rounded-md border border-line bg-surface/95 px-3 py-1.5 text-right shadow-md backdrop-blur-sm"
      aria-label={`Time left today: ${timeLeft.formatted}`}
    >
      <div className="font-mono text-[10px] leading-tight text-muted">
        Left today
      </div>
      <div
        className={`font-mono text-sm font-semibold leading-tight tabular-nums ${toneClass}`}
      >
        {timeLeft.formatted}
      </div>
    </div>
  );
};
