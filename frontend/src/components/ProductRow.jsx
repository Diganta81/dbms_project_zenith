import { useEffect, useState } from "react";
import ProductGrid from "./ProductGrid.jsx";

// A titled list of suggestions. load(product) gets them. Nothing is shown until
// there is something to suggest, also when loading fails.
const ProductRow = ({ title, load, product, className = "" }) => {
  const [products, setProducts] = useState([]);
  const id = product?.product_id;
  const shop_license = product?.shop_license;

  useEffect(() => {
    let current = true;
    setProducts([]);
    load(id && { product_id: id, shop_license })
      .then((result) => current && setProducts(result))
      .catch((error) => console.error(`Error loading "${title}":`, error));
    return () => {
      current = false;
    };
  }, [load, title, id, shop_license]);

  if (!products.length) return null;
  return (
    <section className={className}>
      <div className="page-title">
        <h2>{title}</h2>
      </div>
      <ProductGrid products={products} />
    </section>
  );
};

export default ProductRow;
