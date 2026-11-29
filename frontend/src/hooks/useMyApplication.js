import { useEffect, useState } from 'react';
import { applicationsAPI } from '../services/api';

/** The signed-in student's accommodation application: { loading, application (or null), error }. */
export const useMyApplication = () => {
  const [state, setState] = useState({ loading: true, application: null, error: '' });

  useEffect(() => {
    let cancelled = false;
    applicationsAPI.getMyAccommodation()
      .then((response) => { if (!cancelled) setState({ loading: false, application: response.data.application || null, error: '' }); })
      .catch(() => { if (!cancelled) setState({ loading: false, application: null, error: 'We could not load your application.' }); });
    return () => { cancelled = true; };
  }, []);

  return state;
};
