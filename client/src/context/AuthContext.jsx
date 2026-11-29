import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [measurements, setMeasurements] = useState(null);
  const [checklist, setChecklist] = useState([]);
  const [wishlistIds, setWishlistIds] = useState([]);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('nz_token');
    if (!token) {
      setUser(null);
      setAddresses([]);
      setMeasurements(null);
      setChecklist([]);
      setWishlistIds([]);
      setLoading(false);
      return;
    }
    try {
      const [meData, wishData] = await Promise.all([
        apiRequest('/auth/me'),
        apiRequest('/wishlist').catch(() => ({ wishlist: [] })),
      ]);
      setUser(meData.user);
      setAddresses(meData.addresses || []);
      setMeasurements(meData.measurements || null);
      setChecklist(meData.checklist || []);
      setWishlistIds((wishData.wishlist || []).map((w) => w.id));
    } catch {
      localStorage.removeItem('nz_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (email, password) => {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    localStorage.setItem('nz_token', data.token);
    await refreshProfile();
    return data.user;
  };

  const register = async (payload) => {
    const data = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    localStorage.setItem('nz_token', data.token);
    await refreshProfile();
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('nz_token');
    setUser(null);
    setAddresses([]);
    setMeasurements(null);
    setChecklist([]);
    setWishlistIds([]);
  };

  const toggleWishlist = async (dressId) => {
    if (!user) throw new Error('Please sign in to save outfits to your wishlist.');
    const res = await apiRequest('/wishlist/toggle', {
      method: 'POST',
      body: JSON.stringify({ dress_id: dressId }),
    });
    setWishlistIds((prev) =>
      res.saved ? [...new Set([...prev, dressId])] : prev.filter((id) => id !== dressId)
    );
    return res.saved;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        addresses,
        measurements,
        checklist,
        wishlistIds,
        loading,
        login,
        register,
        logout,
        refreshProfile,
        toggleWishlist,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
