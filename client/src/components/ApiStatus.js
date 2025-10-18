import React, { useState } from 'react';
import './ApiStatus.css';

/**
 * Componente ApiStatus - Muestra el estado de múltiples APIs/servicios
 * 
 * @param {Array} apis - Array de objetos con: { name, status, latency, uptime, code }
 * @param {Date} lastCheckTime - Fecha de la última verificación
 * @param {Function} onRefresh - Callback para refrescar los datos
 */
const ApiStatus = ({ apis, lastCheckTime, onRefresh }) => {
  const [refreshing, setRefreshing] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Actualiza el reloj cada 5 minutos para calcular "hace X tiempo"
  React.useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 300000);
    return () => clearInterval(timer);
  }, []);

  /**
   * Calcula el tiempo transcurrido desde la última verificación
   * Retorna texto legible como "Justo ahora", "Hace 5 min", etc.
   */
  const getTimeAgo = (checkTime) => {
    if (!checkTime) return 'Nunca';
    const diffMs = currentTime - checkTime;
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);

    if (diffSecs < 5) return 'Justo ahora';
    if (diffSecs < 60) return `Hace ${diffSecs} seg`;
    if (diffMins < 60) return `Hace ${diffMins} min`;
    return `Hace ${Math.floor(diffMins / 60)} hr`;
  };

  /**
   * Maneja el click en el botón de actualizar
   * Muestra animación de carga durante 600ms
   */
  const handleRefresh = async () => {
    setRefreshing(true);
    if (onRefresh) {
      await onRefresh();
    }
    setTimeout(() => {
      setRefreshing(false);
    }, 600);
  };

  /**
   * Convierte el status técnico a texto legible en español
   */
  const getStatusText = (status) => {
    switch (status) {
      case 'online': return 'Operativo';
      case 'offline': return 'Fuera de línea';
      case 'warning': return 'Advertencia';
      default: return 'Desconocido';
    }
  };

  /**
   * Genera el contenido del tooltip con toda la información del servicio
   */
  const renderTooltipContent = (api) => {
    return (
      <>
        <div className="tooltip-row">
          <span className="tooltip-label">Estado:</span>
          <span className={`tooltip-status ${api.status}`}>
            {getStatusText(api.status)}
          </span>
        </div>
        {api.latency && api.latency !== 'N/A' && (
          <div className="tooltip-row">
            <span className="tooltip-label">Latencia:</span>
            <span className="tooltip-value">{api.latency}</span>
          </div>
        )}
        {api.code && (
          <div className="tooltip-row">
            <span className="tooltip-label">Código HTTP:</span>
            <span className="tooltip-value">{api.code}</span>
          </div>
        )}
        <div className="tooltip-row">
          <span className="tooltip-label">Uptime:</span>
          <span className="tooltip-value">{api.uptime}</span>
        </div>
        <div className="tooltip-row">
          <span className="tooltip-label">Última verificación:</span>
          <span className="tooltip-value">{getTimeAgo(lastCheckTime)}</span>
        </div>
      </>
    );
  };

  return (
    <div className="status-container">
      <span className="status-title">Estado de APIs</span>

      <div className="status-items">
        {apis.map((api, index) => (
          <div key={index} className="status-item">
            <div className={`status-indicator ${api.status} ${refreshing ? 'pulse' : ''}`}></div>
            <span className="status-name">{api.name}</span>
            <div className="tooltip">
              {renderTooltipContent(api)}
            </div>
          </div>
        ))}
      </div>

      <div className="divider"></div>

      <button className="refresh-btn" onClick={handleRefresh}>
        <svg className={`refresh-icon ${refreshing ? 'rotating' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
        </svg>
        Actualizar
      </button>
    </div>
  );
};

export default ApiStatus;
