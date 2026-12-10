import React from 'react';

export default function Seal({ status, size = 64 }) {
  const mark = {
    halal: <path d="M20 33l8 8 16-18" />,
    haram: <path d="M22 22l20 20M42 22L22 42" />,
    mushbooh: <path d="M32 20v14M32 43v1" />,
    needs_verification: <path d="M26 26a6 6 0 1 1 9 5c-2 1-3 2-3 5m0 6v1" />,
    unknown: <path d="M23 32h18" />,
  }[status];

  return (
    <svg className="seal" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" className="seal-ring" />
      <circle cx="32" cy="32" r="23" className="seal-fill" />
      <g className="seal-mark">{mark}</g>
    </svg>
  );
}