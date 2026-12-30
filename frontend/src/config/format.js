// The database has numbers and texts such as "Rs.1199".
const toNumber = (value) => Number(String(value ?? "").replace(/^\D+/, ""));

// 1199 or "Rs.1199" -> "Rs. 1,199"
export const formatPrice = (value) =>
  `Rs. ${toNumber(value).toLocaleString("en-IN")}`;

// What the customer pays. The shop's own list has no discounted_price.
export const priceNumber = ({ discounted_price, price }) =>
  toNumber(discounted_price ?? price);

// The database has discounts as "(48% OFF)" and as "(Rs. 200 OFF)".
// Working it out from the prices shows all of them the same way.
export const percentOff = (product) =>
  Math.round((1 - priceNumber(product) / toNumber(product.price)) * 100) || 0;

export const isInStock = ({ availability, stock }) =>
  availability !== false && stock !== 0;

export const formatDate = (time) =>
  new Date(time).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
