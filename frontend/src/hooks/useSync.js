import { useState, useEffect } from 'react';
import io from 'socket.io-client';

export function useWebSocket(url) {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [syncStatus, setSyncStatus] = useState({
    isRunning: false,
    stats: {},
    currentPhase: null,
    progress: 0,
    currentChunk: 0,
    totalChunks: 0
  });

  useEffect(() => {
    const newSocket = io(url);
    setSocket(newSocket);

    newSocket.on('connect', () => {
      setIsConnected(true);
      console.log('WebSocket connected');
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
      console.log('WebSocket disconnected');
    });

    // Listen for sync status updates
    newSocket.on('sync:status', (data) => {
      setSyncStatus(data);
    });

    // Listen for sync events
    newSocket.on('sync:started', (data) => {
      setSyncStatus(prev => ({
        ...prev,
        isRunning: true,
        currentPhase: 'starting',
        progress: 0,
        stats: {}
      }));
    });

    newSocket.on('sync:completed', (data) => {
      setSyncStatus(prev => ({
        ...prev,
        isRunning: false,
        stats: data.stats,
        currentPhase: 'completed',
        progress: 100
      }));
    });

    newSocket.on('sync:error', (data) => {
      setSyncStatus(prev => ({
        ...prev,
        isRunning: false,
        currentPhase: 'error',
        error: data.error,
        progress: 0
      }));
    });

    newSocket.on('phase:started', (data) => {
      setSyncStatus(prev => ({
        ...prev,
        currentPhase: data.phase,
        phaseDescription: data.description
      }));
    });

    newSocket.on('phase:completed', (data) => {
      setSyncStatus(prev => ({
        ...prev,
        phaseCompleted: data.phase,
        phaseTotalProcessed: data.totalProcessed
      }));
    });

    newSocket.on('batch:processed', (data) => {
      setSyncStatus(prev => {
        // Update stats
        const newStats = { ...prev.stats };
        if (data.counts) {
          newStats.totalOrders = (newStats.totalOrders || 0) + data.counts.orders;
          newStats.totalLineItems = (newStats.totalLineItems || 0) + data.counts.lineItems;
          newStats.totalTaxes = (newStats.totalTaxes || 0) + data.counts.taxes;
          newStats.totalDiscounts = (newStats.totalDiscounts || 0) + data.counts.discounts;
        }
        
        return {
          ...prev,
          stats: newStats,
          batchStats: data.counts
        };
      });
    });

    newSocket.on('chunk:started', (data) => {
      setSyncStatus(prev => ({
        ...prev,
        currentChunk: data.chunk,
        totalChunks: data.total,
        progress: data.progress || ((data.chunk - 1) / data.total * 100),
        currentChunkLabel: data.range
      }));
    });

    newSocket.on('chunk:completed', (data) => {
      setSyncStatus(prev => ({
        ...prev,
        progress: data.progress || (data.chunk / data.total * 100),
        lastChunkOrderCount: data.orderCount
      }));
    });

    return () => {
      newSocket.close();
    };
  }, [url]);

  const emit = (event, data) => {
    if (socket && isConnected) {
      socket.emit(event, data);
    }
  };

  return {
    socket,
    isConnected,
    syncStatus,
    emit
  };
}