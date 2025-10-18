import { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';
import ApiStatus from './components/ApiStatus';

function App() {
  const [apiStatusData, setApiStatusData] = useState([]);
  const [lastCheckTime, setLastCheckTime] = useState(null);

  /**
   * Transforma los datos del backend al formato que espera el componente ApiStatus
   * Agrega campos adicionales como uptime si es necesario
   */
  const mapApiStatus = (servicesData) => {
    return servicesData.map(service => ({
      name: service.name,
      status: service.status,
      latency: service.responseTime || 'N/A',
      uptime: '99.9%',
      code: service.code
    }));
  };

  /**
   * Obtiene el estado de los servicios desde el backend
   * Actualiza el estado local y registra la hora de la última verificación
   */
  const fetchStatus = async () => {
    try {
      const response = await axios.get('/api/service-status');
      const mappedApis = mapApiStatus(response.data.services);
      setApiStatusData(mappedApis);
      setLastCheckTime(new Date());
    } catch (error) {
      console.error('Error al obtener el estado:', error);
    }
  };

  // Carga inicial al montar el componente
  useEffect(() => {
    fetchStatus();
  }, []);

  return (
    <div className="App">
      {apiStatusData.length > 0 ? (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
          <ApiStatus apis={apiStatusData} lastCheckTime={lastCheckTime} onRefresh={fetchStatus} />
        </div>
      ) : (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
          <div className="loading">Cargando servicios...</div>
        </div>
      )}
    </div>
  );
}

export default App;
