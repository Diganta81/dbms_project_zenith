import { useSyncExternalStore } from "react";

// A list of products that this browser remembers. Only what is needed to find
// a product again is kept; the page loads the current price and stock.
const savedList = (key) => {
  const listeners = new Set();
  let list = [];
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) list = saved.filter((item) => item?.product_id);
  } catch {
    // Unreadable or blocked storage: start with an empty list.
  }
  return {
    get: () => list,
    set: (next) => {
      list = next;
      try {
        localStorage.setItem(key, JSON.stringify(list));
      } catch {
        // The list still works until the page is closed.
      }
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

const compared = savedList("zenith_compare");
const viewed = savedList("zenith_viewed");
const MAX_VIEWED = 9;

export const MAX_COMPARED = 4;

export const isSame = (a, b) =>
  a.product_id === b.product_id && a.shop_license === b.shop_license;

const shorten = ({ product_id, shop_license, product_name, image }) => ({
  product_id,
  shop_license,
  product_name,
  image,
});

export const useCompared = () =>
  useSyncExternalStore(compared.subscribe, compared.get);

// Adds or removes the product. Returns false when the list is full.
export const toggleCompared = (product) => {
  const list = compared.get();
  if (list.some((item) => isSame(item, product))) {
    compared.set(list.filter((item) => !isSame(item, product)));
    return true;
  }
  if (list.length >= MAX_COMPARED) return false;
  compared.set([...list, shorten(product)]);
  return true;
};

export const clearCompared = () => compared.set([]);

export const getViewed = viewed.get;

export const addViewed = (product) => {
  const others = viewed.get().filter((item) => !isSame(item, product));
  viewed.set([shorten(product), ...others].slice(0, MAX_VIEWED));
};
