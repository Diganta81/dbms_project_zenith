// Set VITE_API_URL in frontend/.env to use another backend.
export const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:3000"
).replace(/\/+$/, "");

export const NO_IMAGE = "/no-image.svg";

// Uploaded images come from the API, the others from the public folder. Names
// can contain "%", which must be encoded. Do not use encodeURIComponent: Vite
// does not find files when "&", "," or "+" are encoded.
export const imageUrl = (image) => {
  if (!image) return NO_IMAGE;
  const path = encodeURI(`/${image}`);
  return image.startsWith("uploads/") ? API_URL + path : path;
};

// Use as onError on an <img>.
export const showNoImage = (event) => {
  event.currentTarget.onerror = null;
  event.currentTarget.src = NO_IMAGE;
};
