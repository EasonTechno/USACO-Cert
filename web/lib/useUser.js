import { useEffect, useState } from 'react';
import { api, getUserToken, setUserToken } from './api.js';

export function useCurrentUser() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getUserToken()));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!getUserToken()) return;
    let alive = true;
    api('/api/user/me')
      .then(result => { if (alive) setUser(result.user); })
      .catch(apiError => {
        if (!alive) return;
        if (apiError.status === 401) setUserToken('');
        setError(apiError.message || '账户信息读取失败');
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  return { user, setUser, loading, error };
}
