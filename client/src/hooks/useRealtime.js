import { useEffect, useRef } from 'react';
import { getSocket } from '../lib/socket';

/** Subscribes to Socket.IO events while the component is mounted. handlers: { eventName: fn } */
export function useRealtime(handlers) {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    const socket = getSocket();
    const names = Object.keys(ref.current);
    const bound = names.map((name) => {
      const fn = (payload) => ref.current[name]?.(payload);
      socket.on(name, fn);
      return [name, fn];
    });
    return () => bound.forEach(([name, fn]) => socket.off(name, fn));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
