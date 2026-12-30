import { formatPrice, percentOff, priceNumber } from "../config/format.js";

// Price to pay, with the old price and the discount when there is one.
const Price = ({ product }) => {
  const percent = percentOff(product);
  return (
    <p className="price">
      <strong>{formatPrice(priceNumber(product))}</strong>
      {percent > 0 && <del>{formatPrice(product.price)}</del>}
      {percent > 0 && <span>{percent}% off</span>}
    </p>
  );
};

export default Price;
