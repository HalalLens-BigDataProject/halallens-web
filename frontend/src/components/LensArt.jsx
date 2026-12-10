import React from 'react';

export default function LensArt() {
  return (
    <div className="lens" aria-hidden="true">
      <svg viewBox="0 0 320 320">
        <circle cx="160" cy="160" r="150" className="l-ring l-r1" />
        <circle cx="160" cy="160" r="116" className="l-ring l-r2" />
        <circle cx="160" cy="160" r="82" className="l-core" />
        <g className="l-sweep"><path d="M160 160 L160 10 A150 150 0 0 1 290 85 Z" /></g>
        <path d="M128 162l22 22 42-48" className="l-check" />
      </svg>
      <span className="lens-chip c1">olive oil</span>
      <span className="lens-chip c2">tahini</span>
      <span className="lens-chip c3 warn">gelatin</span>
    </div>
  );
}
