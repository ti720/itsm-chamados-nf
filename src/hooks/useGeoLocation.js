import { useCallback, useState } from 'react';

// Localização do dispositivo, sempre mediante autorização do usuário.
export function useGeoLocation() {
  const [state, setState] = useState({ coords: null, loading: false, error: '' });

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setState({ coords: null, loading: false, error: 'Este dispositivo não permite localização.' });
      return;
    }
    setState({ coords: null, loading: true, error: '' });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setState({
          coords: { latitude: position.coords.latitude, longitude: position.coords.longitude },
          loading: false,
          error: '',
        });
      },
      () => {
        setState({ coords: null, loading: false, error: 'Localização não autorizada no dispositivo.' });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  return { ...state, locate };
}