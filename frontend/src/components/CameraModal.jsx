import React, { useEffect, useRef, useState } from 'react';

export default function CameraModal({ t, onClose, onCode }) {
  const videoRef = useRef(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let stream;
    let stopped = false;
    let timer;
    async function start() {
      if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) {
        setError(t.camUnsupported);
        return;
      }
      try {
        const detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (stopped) return stream.getTracks().forEach((x) => x.stop());
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        const tick = async () => {
          try {
            const found = await detector.detect(videoRef.current);
            if (found[0]?.rawValue) return onCode(found[0].rawValue);
          } catch { /* keep scanning */ }
          if (!stopped) timer = setTimeout(tick, 250);
        };
        tick();
      } catch {
        setError(t.camDenied);
      }
    }
    start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((x) => x.stop());
    };
  }, []); // eslint-disable-line

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={t.camTitle} onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{t.camTitle}</h2>
          <button type="button" className="ghost" onClick={onClose}>{t.close}</button>
        </div>
        {error ? <p className="notice">{error}</p> : (
          <div className="viewfinder">
            <video ref={videoRef} muted playsInline />
            <div className="frame" />
            <p>{t.camHint}</p>
          </div>
        )}
      </div>
    </div>
  );
}
