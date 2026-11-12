import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fleetApi } from './fleetApi';

const FleetContext = createContext({
  loading: true,
  access: null,
  error: null,
  refresh: () => {},
});

export function FleetProvider({ children }) {
  const [state, setState] = useState({
    loading: true,
    access: null,
    bootstrapAvailable: false,
    error: null,
  });

  const refresh = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true }));
    try {
      const data = await fleetApi.session();
      setState({
        loading: false,
        access: data.access,
        bootstrapAvailable: !!data.bootstrapAvailable,
        error: null,
      });
    } catch (error) {
      setState({ loading: false, access: null, bootstrapAvailable: false, error: error.message });
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <FleetContext.Provider value={{ ...state, role: state.access?.fleet_role || null, refresh }}>
      {children}
    </FleetContext.Provider>
  );
}

export const useFleet = () => useContext(FleetContext);