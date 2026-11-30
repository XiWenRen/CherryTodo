import React from 'react';

export type CherryMood = 'happy' | 'wink';

export interface CherryIconProps {
  size?: number;
  className?: string;
  mood?: CherryMood;
  style?: React.CSSProperties;
  title?: string;
}

/**
 * CherryTodo Twin Cherry Monoline Icon
 * Minimalist 1.65px vector craft with subtle semantic cherry tint.
 */
export const CherryIcon: React.FC<CherryIconProps> = ({
  size = 20,
  className = '',
  mood = 'happy',
  style = {},
  title,
}) => {
  return (
    <span
      className={`inline-flex items-center justify-center select-none pointer-events-none overflow-visible ${className}`}
      style={{
        width: size,
        height: size,
        ...style,
      }}
      title={title}
    >
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="w-full h-full overflow-visible"
      >
        {/* Twin curved stems */}
        <path d="M8.5 12.4 Q 10.2 7.2 13 3.5" stroke="currentColor" />
        <path d="M15.8 13.1 Q 14.8 7.8 13 3.5" stroke="currentColor" />

        {/* Single-stroke leaf */}
        <path
          d="M13 3.5 Q 17.5 3.2 19 6.2 Q 15.2 7.2 13 3.5 Z"
          stroke="var(--accent-cherry)"
          fill="var(--accent-cherry-subtle)"
        />

        {/* Twin cherries */}
        <circle
          cx="7.5"
          cy="16.5"
          r="4.2"
          stroke="currentColor"
          fill="var(--accent-cherry-subtle)"
        />
        <circle
          cx="16.5"
          cy="17.2"
          r="4.2"
          stroke="currentColor"
          fill="var(--accent-cherry-subtle)"
        />

        {/* Subtle inner highlight arc */}
        {mood === 'wink' && (
          <>
            <path
              d="M5.6 15.2 A 2.3 2.3 0 0 1 7.3 13.9"
              stroke="var(--accent-cherry)"
              strokeWidth="1.2"
            />
            <path
              d="M14.6 15.9 A 2.3 2.3 0 0 1 16.3 14.6"
              stroke="var(--accent-cherry)"
              strokeWidth="1.2"
            />
          </>
        )}
      </svg>
    </span>
  );
};
