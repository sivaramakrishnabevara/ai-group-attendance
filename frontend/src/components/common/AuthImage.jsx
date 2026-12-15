import React, { useEffect, useState } from 'react';
import axios from 'axios';

export default function AuthImage({ src, alt = '', style = {}, className = '' }) {
  const [objectUrl, setObjectUrl] = useState('');

  useEffect(() => {
    let active = true;
    let createdUrl = '';

    async function loadProtectedImage() {
      if (!src) {
        setObjectUrl('');
        return;
      }

      if (!src.startsWith('/uploads')) {
        setObjectUrl(src);
        return;
      }

      try {
        const apiBase = import.meta.env.VITE_API_BASE_URL || '/api';
        const originBase = apiBase.endsWith('/api') ? apiBase.slice(0, -4) : '';
        const targetUrl = `${originBase}${src}`;
        const token = localStorage.getItem('token');

        const res = await axios.get(targetUrl, {
          responseType: 'blob',
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            'ngrok-skip-browser-warning': 'true'
          }
        });

        if (active) {
          createdUrl = URL.createObjectURL(res.data);
          setObjectUrl(createdUrl);
        }
      } catch {
        if (active) setObjectUrl('');
      }
    }

    loadProtectedImage();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [src]);

  if (!objectUrl) {
    return null;
  }

  return <img src={objectUrl} alt={alt} style={style} className={className} />;
}
