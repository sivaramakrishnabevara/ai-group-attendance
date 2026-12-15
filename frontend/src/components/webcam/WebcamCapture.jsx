import React, { useRef, useEffect, useState, forwardRef, useImperativeHandle } from 'react';
import { Camera, RefreshCw, AlertCircle, SwitchCamera } from 'lucide-react';

const WebcamCapture = forwardRef(({ onCapture, onStreamReady, onFacingModeChange, showOvalGuide = false, isOvalValid = false, ovalInstruction = '', defaultFacingMode = 'user' }, ref) => {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [hasPermission, setHasPermission] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [videoDevices, setVideoDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [facingMode, setFacingMode] = useState(defaultFacingMode);
  const [isSwitching, setIsSwitching] = useState(false);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  // Start webcam with either a specific deviceId or a facingMode ('user' | 'environment')
  const startCamera = async ({ deviceId = '', targetFacingMode = facingMode } = {}) => {
    try {
      stopStream();

      const baseVideo = {
        width: { ideal: 1280 },
        height: { ideal: 720 }
      };

      const primaryConstraints = {
        video: deviceId
          ? { ...baseVideo, deviceId: { exact: deviceId } }
          : { ...baseVideo, facingMode: { exact: targetFacingMode } },
        audio: false
      };

      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(primaryConstraints);
      } catch (constraintErr) {
        // Fallback when exact facingMode is not supported (e.g. desktop webcams)
        if (!deviceId && (constraintErr.name === 'OverconstrainedError' || constraintErr.name === 'NotFoundError')) {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { ...baseVideo, facingMode: targetFacingMode },
            audio: false
          });
        } else {
          throw constraintErr;
        }
      }

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play();
          if (onStreamReady) {
            onStreamReady(videoRef.current);
          }
        };
      }

      const activeTrack = stream.getVideoTracks()[0];
      const settings = activeTrack?.getSettings ? activeTrack.getSettings() : {};
      if (settings.deviceId) {
        setSelectedDeviceId(settings.deviceId);
      }
      if (settings.facingMode === 'user' || settings.facingMode === 'environment') {
        setFacingMode(settings.facingMode);
        if (onFacingModeChange) onFacingModeChange(settings.facingMode);
      } else if (!deviceId) {
        setFacingMode(targetFacingMode);
        if (onFacingModeChange) onFacingModeChange(targetFacingMode);
      }

      setHasPermission(true);
      setErrorMessage('');

      // Enumerate devices
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === 'videoinput');
      setVideoDevices(cams);
      if (cams.length > 0 && !settings.deviceId && !deviceId) {
        setSelectedDeviceId(cams[0].deviceId);
      }
    } catch (err) {
      console.error('Camera access error:', err);
      setHasPermission(false);
      setErrorMessage('Could not access webcam. Please ensure camera permissions are granted in your browser.');
    }
  };

  useEffect(() => {
    startCamera({ targetFacingMode: defaultFacingMode });
    return () => {
      stopStream();
    };
  }, []);

  const flipCamera = async () => {
    if (isSwitching) return;
    setIsSwitching(true);
    try {
      const nextFacingMode = facingMode === 'user' ? 'environment' : 'user';

      // If on desktop with multiple webcams and no facingMode difference, cycle deviceId as fallback
      if (videoDevices.length > 1) {
        const currentIdx = videoDevices.findIndex((d) => d.deviceId === selectedDeviceId);
        // Try facingMode first (standard for mobile front/back cameras)
        try {
          await startCamera({ targetFacingMode: nextFacingMode });
          const activeTrack = streamRef.current?.getVideoTracks()?.[0];
          const activeDeviceId = activeTrack?.getSettings?.().deviceId;
          // If browser returned the exact same deviceId, cycle to the next video device
          if (activeDeviceId && activeDeviceId === selectedDeviceId) {
            const nextCam = videoDevices[(currentIdx + 1) % videoDevices.length];
            await startCamera({ deviceId: nextCam.deviceId });
          }
          return;
        } catch {
          const nextCam = videoDevices[(currentIdx + 1) % videoDevices.length];
          await startCamera({ deviceId: nextCam.deviceId });
          return;
        }
      }

      await startCamera({ targetFacingMode: nextFacingMode });
    } finally {
      setIsSwitching(false);
    }
  };

  // Expose capture and flip methods to parent component via ref
  useImperativeHandle(ref, () => ({
    captureBlob: () => {
      return new Promise((resolve, reject) => {
        if (!videoRef.current) {
          return reject(new Error('Video element not available'));
        }
        const video = videoRef.current;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 1280;
        canvas.height = video.videoHeight || 720;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        canvas.toBlob((blob) => {
          if (!blob) return reject(new Error('Failed to capture frame'));
          const file = new File([blob], `capture_${Date.now()}.jpg`, { type: 'image/jpeg' });
          resolve({
            blob,
            file,
            dataUrl: canvas.toDataURL('image/jpeg', 0.95),
            width: canvas.width,
            height: canvas.height
          });
        }, 'image/jpeg', 0.95);
      });
    },
    getVideoElement: () => videoRef.current,
    flipCamera,
    switchFacingMode: (mode) => startCamera({ targetFacingMode: mode }),
    getFacingMode: () => facingMode
  }));

  const handleDeviceChange = (e) => {
    const id = e.target.value;
    setSelectedDeviceId(id);
    startCamera({ deviceId: id });
  };

  return (
    <div style={{ position: 'relative', width: '100%', borderRadius: '14px', overflow: 'hidden', backgroundColor: '#0f172a' }}>
      {hasPermission === false ? (
        <div style={{
          aspectRatio: '16 / 9',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          color: '#ffffff',
          textAlign: 'center'
        }}>
          <AlertCircle size={48} color="#ef4444" style={{ marginBottom: '1rem' }} />
          <h4 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '0.5rem' }}>Camera Access Required</h4>
          <p style={{ fontSize: '0.875rem', color: '#94a3b8', maxWidth: '420px', marginBottom: '1.25rem' }}>
            {errorMessage}
          </p>
          <button onClick={() => startCamera({ deviceId: selectedDeviceId, targetFacingMode: facingMode })} className="btn btn-primary btn-sm">
            <RefreshCw size={16} /> Try Again
          </button>
        </div>
      ) : (
        <div className="webcam-viewport-wrapper">
          <video
            ref={videoRef}
            playsInline
            muted
            className="webcam-video-element"
          />

          {/* Oval Guide for Single Student 5-step Enrollment */}
          {showOvalGuide && (
            <>
              <div className={`camera-oval-guide ${isOvalValid ? 'valid' : 'invalid'}`} />
              {ovalInstruction && (
                <div style={{
                  position: 'absolute',
                  bottom: '20px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  backgroundColor: isOvalValid ? 'rgba(5, 150, 105, 0.9)' : 'rgba(239, 68, 68, 0.9)',
                  color: '#ffffff',
                  padding: '8px 18px',
                  borderRadius: '9999px',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  boxShadow: '0 4px 6px -1px rgba(0,0,0,0.3)',
                  backdropFilter: 'blur(4px)',
                  textAlign: 'center',
                  zIndex: 20
                }}>
                  {ovalInstruction}
                </div>
              )}
            </>
          )}

          {/* Camera switcher & Flip Cam toolbar */}
          <div style={{
            position: 'absolute',
            top: '12px',
            right: '12px',
            zIndex: 30,
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <button
              type="button"
              onClick={flipCamera}
              disabled={isSwitching}
              title={facingMode === 'user' ? 'Flip to Back Camera' : 'Flip to Front Camera'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: 'rgba(15, 23, 42, 0.8)',
                color: '#ffffff',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                padding: '6px 10px',
                borderRadius: '8px',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: isSwitching ? 'wait' : 'pointer',
                backdropFilter: 'blur(4px)'
              }}
            >
              <SwitchCamera size={15} />
              <span>{facingMode === 'user' ? 'Back Cam' : 'Front Cam'}</span>
            </button>

            {videoDevices.length > 1 && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: 'rgba(15, 23, 42, 0.8)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                padding: '5px 8px',
                borderRadius: '8px',
                backdropFilter: 'blur(4px)'
              }}>
                <Camera size={14} color="#ffffff" />
                <select
                  value={selectedDeviceId}
                  onChange={handleDeviceChange}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#ffffff',
                    fontSize: '0.75rem',
                    outline: 'none',
                    cursor: 'pointer',
                    maxWidth: '110px'
                  }}
                >
                  {videoDevices.map((d, i) => (
                    <option key={d.deviceId || i} value={d.deviceId} style={{ background: '#0f172a' }}>
                      {d.label || `Camera ${i + 1}`}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
});

export default WebcamCapture;
