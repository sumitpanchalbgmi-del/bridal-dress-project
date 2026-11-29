import { createContext, useContext, useEffect, useState } from 'react';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('nz_cart') || '[]');
    } catch {
      return [];
    }
  });

  const [compareIds, setCompareIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('nz_compare') || '[]');
    } catch {
      return [];
    }
  });

  const [recentlyViewed, setRecentlyViewed] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('nz_recent') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('nz_cart', JSON.stringify(items));
  }, [items]);

  useEffect(() => {
    localStorage.setItem('nz_compare', JSON.stringify(compareIds));
  }, [compareIds]);

  useEffect(() => {
    localStorage.setItem('nz_recent', JSON.stringify(recentlyViewed));
  }, [recentlyViewed]);

  const addToCart = (cartItem) => {
    setItems((prev) => [...prev, { quantity: 1, ...cartItem, cartKey: `${cartItem.dress_id}-${Date.now()}` }]);
  };

  const updateCartItem = (cartKey, patch) => {
    setItems((prev) => prev.map((item) => (item.cartKey === cartKey ? { ...item, ...patch } : item)));
  };

  const removeFromCart = (cartKey) => {
    setItems((prev) => prev.filter((i) => i.cartKey !== cartKey));
  };

  const clearCart = () => setItems([]);

  const toggleCompare = (dress) => {
    setCompareIds((prev) => {
      if (prev.includes(dress.id)) return prev.filter((id) => id !== dress.id);
      if (prev.length >= 3) return [...prev.slice(1), dress.id];
      return [...prev, dress.id];
    });
  };

  const clearCompare = () => setCompareIds([]);

  const recordViewed = (dress) => {
    if (!dress?.id) return;
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((d) => d.id !== dress.id);
      return [
        {
          id: dress.id,
          slug: dress.slug,
          name: dress.name,
          designer: dress.designer,
          rental_price_3day: dress.rental_price_3day,
          image: dress.images?.[0] || '',
        },
        ...filtered,
      ].slice(0, 6);
    });
  };

  return (
    <CartContext.Provider
      value={{
        items,
        addToCart,
        updateCartItem,
        removeFromCart,
        clearCart,
        compareIds,
        toggleCompare,
        clearCompare,
        recentlyViewed,
        recordViewed,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
