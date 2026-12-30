import "../styles/productCard.css";
import ProductCard from "./productCard.jsx";

// products is undefined while they are loading.
const ProductGrid = ({ products, placeholders = 12 }) => (
  <div className="product-grid" aria-busy={!products}>
    {products
      ? products.map((product) => (
          <ProductCard
            key={`${product.product_id}-${product.shop_license}`}
            product={product}
          />
        ))
      : Array.from({ length: placeholders }, (_, index) => (
          <div key={index} className="product-card is-loading">
            <div className="product-card-image" />
            <div />
          </div>
        ))}
  </div>
);

export default ProductGrid;
