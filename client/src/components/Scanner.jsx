// Barcode / QR scanner using the device camera (html5-qrcode library).
// Works on a phone or a laptop webcam. Browsers only allow camera access on
// https:// pages or on localhost.
import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Modal } from './ui.jsx';

export default function Scanner({ onScan, onClose }) {
  const [error, setError] = useState('');
  const done = useRef(false);

  useEffect(() => {
    const reader = new Html5Qrcode('scanner-box');
    let running = false;
    let closed = false;
    const stop = () => reader.stop().then(() => reader.clear()).catch(() => {});

    reader
      .start(
        { facingMode: 'environment' }, // back camera on phones
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (text) => {
          // The camera keeps reading frames, so make sure we report only once.
          if (done.current) return;
          done.current = true;
          onScan(text.trim());
        },
        () => {} // called for every frame without a code; nothing to do
      )
      .then(() => {
        running = true;
        if (closed) stop();
      })
      .catch(() => setError('Could not open the camera. Allow camera access, or type the SKU instead.'));

    return () => {
      closed = true;
      if (running) stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Modal title="Scan barcode or QR code" onClose={onClose}>
      <div id="scanner-box" className="scanner-box" />
      {error ? <div className="alert error">{error}</div> : <p className="muted">Point the camera at the product code.</p>}
    </Modal>
  );
}
