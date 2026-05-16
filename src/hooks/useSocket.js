/**
 * useSocket.js — Optional Socket.IO hook for real-time agent traces.
 *
 * The backend emits 'trace' events via Socket.IO on port 5000.
 * This hook listens and pushes them into the Zustand store.
 *
 * Socket.IO is optional — if the backend doesn't have it installed,
 * the hook silently degrades (no crash, no UI error).
 */
import { useEffect, useRef } from 'react';
import { useFundStore } from '../store/index.js';

export const useSocket = () => {
  const addTrace = useFundStore((state) => state.addTrace);
  const socketRef = useRef(null);

  useEffect(() => {
    // Dynamically import socket.io-client so the frontend still loads
    // even if the package hasn't been installed yet.
    let cancelled = false;

    import('socket.io-client')
      .then(({ default: io }) => {
        if (cancelled) return;

        // Connect to backend (proxied in production, direct in dev via full URL)
        const socket = io('http://localhost:5000', {
          transports: ['websocket', 'polling'],
          reconnectionAttempts: 3,
          timeout: 5000,
        });

        socketRef.current = socket;

        socket.on('connect', () => {
          console.info('[Socket.IO] Connected to FundForge backend');
        });

        socket.on('trace', (data) => {
          addTrace({
            agent: data.agent || 'Agent',
            action: data.action || data.message || JSON.stringify(data),
            status: data.status || 'running',
            time: data.time || new Date().toLocaleTimeString(),
          });
        });

        socket.on('connect_error', (err) => {
          // Silent — backend may not have socket.io installed
          console.debug('[Socket.IO] Connection skipped:', err.message);
        });
      })
      .catch(() => {
        // socket.io-client not installed — graceful fallback
        console.debug('[Socket.IO] socket.io-client not available, real-time disabled');
      });

    return () => {
      cancelled = true;
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [addTrace]);

  return socketRef.current;
};

export default useSocket;
