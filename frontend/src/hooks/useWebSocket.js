import { useEffect, useRef, useState } from 'react';
import { API_BASE_URL } from '../services/api';

function buildMonitoringWsUrl(token) {
  let wsBase;
  if (API_BASE_URL.startsWith('http')) {
    const apiUrl = new URL(API_BASE_URL);
    const wsProtocol = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:';
    wsBase = `${wsProtocol}//${apiUrl.host}`;
  } else {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    wsBase = `${protocol}//${window.location.host}`;
  }
  return `${wsBase}/ws/monitoring?token=${encodeURIComponent(token)}`;
}

export function useMonitoringWebSocket(enabled = true) {
  const [events, setEvents] = useState([]);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);

  useEffect(() => {
    if (!enabled) return;

    const token = localStorage.getItem('diaspark_access_token');
    if (!token) return;

    const wsUrl = buildMonitoringWsUrl(token);

    let ws;
    try {
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => setConnected(true);
      ws.onclose = () => setConnected(false);
      ws.onerror = () => setConnected(false);
      ws.onmessage = (msg) => {
        try {
          const payload = JSON.parse(msg.data);
          setEvents((prev) => [payload, ...prev].slice(0, 100));
        } catch {
          // ignore malformed messages
        }
      };
    } catch {
      setConnected(false);
    }

    return () => {
      if (ws) ws.close();
    };
  }, [enabled]);

  return { events, connected };
}
