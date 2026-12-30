import { message } from "antd";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiDelete, apiGet, apiPost } from "../config/api.js";

const send = { GET: apiGet, POST: apiPost, DELETE: apiDelete };

// Calls /admin/... and returns the answer. Throws an Error with the text of the
// server when something is wrong.
export const adminRequest = async (method, path, body) => {
  let response;
  try {
    response = await send[method](`/admin${path}`, body);
  } catch (error) {
    console.error(error);
    throw new Error("The server cannot be reached.");
  }
  if (response.status !== 200) throw new Error(await response.text());
  return response.json();
};

// Runs a change and shows how it went. Returns the answer, or null when it failed.
export const save = async (method, path, body, success = "Saved") => {
  try {
    const result = await adminRequest(method, path, body);
    message.success(success);
    window.dispatchEvent(new Event("admin-changed")); // the numbers in the menu
    return result;
  } catch (error) {
    message.error(error.message);
    return null;
  }
};

// Loads data and loads it again when the path changes. A path of null loads nothing.
export const useLoad = (path) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(path));
  const latest = useRef(0);

  const reload = useCallback(async () => {
    latest.current += 1;
    const number = latest.current;
    if (!path) {
      setData(null);
      return;
    }
    setLoading(true);
    try {
      const result = await adminRequest("GET", path);
      if (number === latest.current) setData(result); // not an older answer
    } catch (error) {
      if (number === latest.current) message.error(error.message);
    } finally {
      if (number === latest.current) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    reload();
    return () => {
      latest.current += 1;
    };
  }, [reload]);

  return { data, loading, reload };
};

// Filters are kept in the address, so a refresh or "back" keeps them.
export const useFilters = () => {
  const [params, setParams] = useSearchParams();
  const values = Object.fromEntries(params);
  const change = (changes) => {
    const next = { ...values, page: undefined, ...changes };
    setParams(
      Object.fromEntries(Object.entries(next).filter(([, value]) => value)),
      { replace: true },
    );
  };
  return { values, change, query: params.toString() };
};

// Paging of an antd table for the answer of a list.
export const paging = (data, { values, change }) => ({
  current: Number(values.page) || 1,
  pageSize: data?.pageSize || 20,
  total: data?.total || 0,
  showSizeChanger: false,
  hideOnSinglePage: true,
  onChange: (page) => change({ page: page > 1 ? String(page) : undefined }),
});

export const productPath = ({ product_id, shop_license }) =>
  `/products/${encodeURIComponent(product_id)}/${encodeURIComponent(shop_license)}`;

// The download needs the login token, so a normal link does not work.
export const downloadCsv = async (path, name) => {
  try {
    const response = await apiGet(`/admin${path}`);
    if (response.status !== 200) throw new Error(await response.text());
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await response.blob());
    link.download = name;
    link.click();
    URL.revokeObjectURL(link.href);
  } catch (error) {
    console.error(error);
    message.error("Could not download the file");
  }
};
