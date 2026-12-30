import { message } from "antd";
import { Link, useNavigate } from "react-router-dom";
import { apiPost } from "../config/api.js";
import { imageUrl, showNoImage } from "../config/config.js";
import { isInStock } from "../config/format.js";
import "../styles/compare.css";
import CompareButton from "./CompareButton.jsx";
import { useData } from "./Datacontext.jsx";
import Price from "./Price.jsx";

// replace={false}: on the product page a card opens the same address, and the
// Back button must still return to the product before.
const ProductCard = ({ product }) => {
  const { isLoggedIn, isShopLoggedIn } = useData();
  const navigate = useNavigate();
  const inStock = isInStock(product);

  const handleAddToCart = async () => {
    if (!isLoggedIn) {
      message.info("Please log in to add products to your cart");
      navigate("/login");
      return;
    }
    try {
      const response = await apiPost("/add_to_cart", {
        products: [
          {
            product_id: product.product_id,
            license: product.shop_license,
            quantity: 1,
          },
        ],
      });
      if (response.status === 200) {
        message.success("Product added to cart");
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error adding to cart:", error);
      message.error("Error adding to cart");
    }
  };

  return (
    <article className="product-card">
      <Link
        className="product-card-image"
        to="/productDetails"
        state={{ product }}
        replace={false}
        tabIndex={-1}
        aria-hidden="true"
      >
        <img
          src={imageUrl(product.image)}
          onError={showNoImage}
          alt=""
          loading="lazy"
        />
      </Link>
      <Link
        className="product-card-details"
        to="/productDetails"
        state={{ product }}
        replace={false}
      >
        <p className="product-card-brand">{product.brand_name}</p>
        <h3>{product.product_name}</h3>
        <Price product={product} />
      </Link>
      {!isShopLoggedIn && inStock && product.has_variants && (
        <Link
          className="btn btn-outline btn-small add-to-cart"
          to="/productDetails"
          state={{ product }}
          replace={false}
        >
          Choose option
        </Link>
      )}
      {!isShopLoggedIn && !(inStock && product.has_variants) && (
        <button
          type="button"
          className="btn btn-outline btn-small add-to-cart"
          disabled={!inStock}
          onClick={handleAddToCart}
        >
          {inStock ? "Add to cart" : "Out of stock"}
        </button>
      )}
      <CompareButton product={product} className="compare-link" />
    </article>
  );
};

export default ProductCard;
