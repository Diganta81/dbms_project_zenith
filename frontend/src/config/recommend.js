import { apiGet, apiPost } from "./api.js";
import { getViewed, isSame } from "./savedProducts.js";

const read = async (request) => {
  const response = await request;
  if (response.status !== 200) throw new Error(await response.text());
  return response.json();
};

const byProduct = (path, { product_id }) =>
  read(apiGet(`${path}?${new URLSearchParams({ product_id })}`));

// Current price, stock and rating of products.
export const loadProducts = (products) =>
  read(
    apiPost("/product_list", {
      products: products.map(({ product_id, shop_license }) => ({
        product_id,
        shop_license,
      })),
    }),
  );

export const loadSimilar = (product) => byProduct("/similar", product);
export const loadBoughtTogether = (product) =>
  byProduct("/bought_together", product);
export const loadRecommended = () => read(apiGet("/recommended"));

// Without the product that is open now.
export const loadViewed = async (product) => {
  const list = getViewed().filter((item) => !product || !isSame(item, product));
  return list.length ? loadProducts(list.slice(0, 8)) : [];
};
