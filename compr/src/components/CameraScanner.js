import React, { useRef, useEffect, useState } from 'react';
import { identifyCardFromImage } from '../utils/api';

export default function CameraScanner({ onResult, onClose }) {
  const videoRef   = useRef(null);
  const canvasRef  = useRef(null);
  const streamRef  = useRef(null);
  const [status,   setStatus]  = useState('starting'); // starting | ready | processing | error
  const [errorMsg, setErrorMsg]= useState('');

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width:  { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current       = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setStatus('ready');
    } catch (err) {
      setStatus('error');
      setErrorMsg('Camera access denied. Please allow camera in your browser settings.');
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
  };

  const captureAndSend = async () => {
    if (status !== 'ready') return;
    setStatus('processing');

    const canvas  = canvasRef.current;
    const video   = videoRef.current;
    canvas.width  = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);

    const base64 = canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
    try {
      const result = await identifyCardFromImage(base64);
      stopCamera();
      onResult(result);
    } catch (err) {
      setStatus('ready');
      // Still return the image for manual entry
      onResult({ error: err.message, raw: '', name: '', setName: '', itemType: 'single', confidence: 'low' });
    }
  };

  return (
    <div className="camera-overlay">
      {/* Video feed */}
      <video ref={videoRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} playsInline muted />
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {/* Dark vignette overlay */}
      <div style={{
        position: 'absolute', inset: 0,
        background: 'radial-gradient(ellipse 70% 50% at 50% 35%, transparent 40%, rgba(0,0,0,0.7) 100%)',
      }} />

      {/* Top bar */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0,
        padding: 'max(16px, env(safe-area-inset-top)) 16px 16px',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        background: 'linear-gradient(to bottom, rgba(0,0,0,0.6), transparent)',
      }}>
        <button onClick={() => { stopCamera(); onClose(); }}
          style={{ background: 'none', border: 'none', color: '#fff', fontSize: '1rem', cursor: 'pointer', padding: '8px' }}>
          ✕ Cancel
        </button>
        <p style={{ color: 'var(--gold)', fontWeight: 600 }}>Scan Card</p>
        <div style={{ width: 60 }} />
      </div>

      {/* Card guide box */}
      <div style={{
        position: 'absolute', top: '50%', left: '50%',
        transform: 'translate(-50%, -65%)',
        width: 'min(300px, 82vw)',
        aspectRatio: '88 / 63',
      }}>
        <div className="camera-guide">
          <div className="camera-guide-inner" />
        </div>
      </div>

      {/* Guide text */}
      <div style={{
        position: 'absolute', top: '52%', left: 0, right: 0,
        textAlign: 'center', padding: '0 32px',
      }}>
        {status === 'starting' && <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.85rem' }}>Starting camera...</p>}
        {status === 'ready'    && <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.85rem' }}>Centre the card in the frame</p>}
        {status === 'processing' && (
          <p style={{ color: 'var(--gold)', fontSize: '0.9rem', fontWeight: 600 }}>
            🔍 Identifying card...
          </p>
        )}
        {status === 'error' && (
          <p style={{ color: 'var(--rose)', fontSize: '0.85rem' }}>{errorMsg}</p>
        )}
      </div>

      {/* Capture button */}
      <div style={{
        position: 'absolute', bottom: 'max(48px, env(safe-area-inset-bottom))',
        left: 0, right: 0, display: 'flex', justifyContent: 'center',
      }}>
        {status === 'ready' && (
          <button onClick={captureAndSend} style={{
            width: 76, height: 76, borderRadius: '50%',
            background: 'var(--gold)', border: '4px solid white',
            cursor: 'pointer', fontSize: '1.5rem',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
          }}>📸</button>
        )}
        {status === 'processing' && (
          <div style={{
            width: 76, height: 76, borderRadius: '50%',
            border: '4px solid var(--gold)', borderTopColor: 'transparent',
            animation: 'spin 1s linear infinite',
          }} />
        )}
      </div>

      {/* Fallback button */}
      {status === 'ready' && (
        <div style={{ position: 'absolute', bottom: 'max(16px, env(safe-area-inset-bottom))', left: 0, right: 0, textAlign: 'center' }}>
          <button onClick={() => { stopCamera(); onResult({ name: '', setName: '', itemType: 'single', confidence: 'none', manual: true }); }}
            style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.6)', fontSize: '0.82rem', cursor: 'pointer' }}>
            Enter manually instead
          </button>
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  );
}
