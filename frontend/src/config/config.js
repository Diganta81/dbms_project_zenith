// Set VITE_API_URL in frontend/.env to use another backend.
export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

// Image names can contain characters such as "%", which must be encoded.
export const imageUrl = (image) =>
  image
    ? "/" + image.split("/").map(encodeURIComponent).join("/")
    : "/product.avif";
