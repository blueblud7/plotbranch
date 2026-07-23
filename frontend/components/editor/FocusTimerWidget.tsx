'use client';

import { useState, useEffect, useRef } from 'react';
import { X, Play, Pause, RotateCcw, Timer } from 'lucide-react';

const PRESETS = [
  { label: '15분', minutes: 15 },
  { label: '25분', minutes: 25 },
  { label: '45분', minutes: 45 },
  { label: '60분', minutes: 60 },
];

type TimerState = 'idle' | 'running' | 'paused' | 'done';

interface FocusTimerWidgetProps {
  onClose: () => void;
}

export default function FocusTimerWidget({ onClose }: FocusTimerWidgetProps) {
  const [selectedMinutes, setSelectedMinutes] = useState(25);
  const [remaining, setRemaining] = useState(25 * 60); // seconds
  const [timerState, setTimerState] = useState<TimerState>('idle');
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const totalSeconds = selectedMinutes * 60;
  const progress = timerState === 'idle' ? 0 : ((totalSeconds - remaining) / totalSeconds) * 100;
  const displayMin = String(Math.floor(remaining / 60)).padStart(2, '0');
  const displaySec = String(remaining % 60).padStart(2, '0');

  useEffect(() => {
    if (timerState === 'running') {
      intervalRef.current = setInterval(() => {
        setRemaining((prev) => {
          if (prev <= 1) {
            clearInterval(intervalRef.current!);
            setTimerState('done');
            // Browser notification if permitted
            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              new Notification('PlotBranch', { body: '집중 시간이 끝났습니다! 잠깐 쉬어가세요.' });
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [timerState]);

  const handleStart = () => {
    if (timerState === 'idle' || timerState === 'done') {
      setRemaining(selectedMinutes * 60);
    }
    setTimerState('running');
    // Request notification permission
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  };

  const handlePause = () => {
    setTimerState('paused');
  };

  const handleReset = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setTimerState('idle');
    setRemaining(selectedMinutes * 60);
  };

  const handlePreset = (minutes: number) => {
    if (timerState === 'running' || timerState === 'paused') return;
    setSelectedMinutes(minutes);
    setRemaining(minutes * 60);
    setTimerState('idle');
  };

  const isActive = timerState === 'running' || timerState === 'paused';

  const circumference = 2 * Math.PI * 28; // r=28
  const strokeDashoffset = circumference * (1 - progress / 100);

  return (
    <div className="absolute bottom-20 right-4 z-40 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xl w-56 p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 dark:text-gray-200">
          <Timer size={14} />
          집중 타이머
        </div>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
        >
          <X size={14} />
        </button>
      </div>

      {/* Circular progress */}
      <div className="flex justify-center mb-3">
        <div className="relative w-20 h-20">
          <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
            <circle
              cx="32" cy="32" r="28"
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              className="text-gray-100 dark:text-gray-800"
            />
            <circle
              cx="32" cy="32" r="28"
              fill="none"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className={`transition-all duration-1000 ${
                timerState === 'done'
                  ? 'stroke-green-500'
                  : timerState === 'paused'
                  ? 'stroke-yellow-500'
                  : 'stroke-accent-500'
              }`}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span
              className={`text-base font-bold tabular-nums ${
                timerState === 'done'
                  ? 'text-green-600 dark:text-green-400'
                  : 'text-gray-800 dark:text-gray-100'
              }`}
            >
              {timerState === 'done' ? '완료!' : `${displayMin}:${displaySec}`}
            </span>
          </div>
        </div>
      </div>

      {/* Preset buttons */}
      <div className="flex gap-1 mb-3">
        {PRESETS.map((p) => (
          <button
            key={p.minutes}
            onClick={() => handlePreset(p.minutes)}
            disabled={isActive}
            className={`flex-1 text-xs py-1 rounded-lg transition ${
              selectedMinutes === p.minutes && !isActive
                ? 'bg-accent-500 text-white'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-50'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Controls */}
      <div className="flex gap-2">
        {timerState === 'running' ? (
          <button
            onClick={handlePause}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 rounded-xl text-sm font-medium hover:bg-yellow-200 dark:hover:bg-yellow-900/50 transition"
          >
            <Pause size={13} />
            일시정지
          </button>
        ) : (
          <button
            onClick={handleStart}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-accent-500 hover:bg-accent-600 text-white rounded-xl text-sm font-medium transition"
          >
            <Play size={13} />
            {timerState === 'paused' ? '재개' : timerState === 'done' ? '다시' : '시작'}
          </button>
        )}
        {(isActive || timerState === 'done') && (
          <button
            onClick={handleReset}
            className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition"
            title="초기화"
          >
            <RotateCcw size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
