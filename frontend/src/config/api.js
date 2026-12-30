import { API_URL } from "./config.js";

const TOKEN_KEY = "zenith_token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const saveToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

// Sent when the server no longer accepts our token, see Datacontext.jsx.
export const SESSION_EXPIRED = "zenith-session-expired";

const request = async (path, options) => {
  const token = getToken();
  const headers = { ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  // A 401 from a login page only means a wrong password.
  const isLogin = path.toLowerCase().endsWith("login");
  if (response.status === 401 && !isLogin && token && token === getToken()) {
    window.dispatchEvent(new Event(SESSION_EXPIRED));
  }
  return response;
};

export const apiGet = (path) => request(path, { method: "GET" });

// body is a plain object, or FormData when it contains a file.
export const apiPost = (path, body = {}) =>
  body instanceof FormData
    ? request(path, { method: "POST", body })
    : request(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

export const apiDelete = (path) => request(path, { method: "DELETE" });

// Turns an object, plus the file list of an antd Upload, into FormData.
export const withImage = (values, fileList) => {
  const body = new FormData();
  Object.entries(values).forEach(([key, value]) =>
    body.append(key, value ?? ""),
  );
  const file = fileList[0]?.originFileObj;
  if (file) body.append("image", file);
  return body;
};
