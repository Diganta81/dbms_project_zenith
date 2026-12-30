import { message } from "antd";
import { useEffect, useState } from "react";
import { FiMinus, FiPlus } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import { apiPost } from "../config/api.js";
import { imageUrl, showNoImage } from "../config/config.js";
import { formatPrice, priceNumber } from "../config/format.js";
import "../styles/cart.css";
import { useData } from "./Datacontext.jsx";
import EmptyState from "./EmptyState.jsx";
import Price from "./Price.jsx";

const Cart = () => {
  const navigate = useNavigate();
  const { isLoggedIn } = useData();
  const [products, setProducts] = useState();

  const fetchProducts = async () => {
    try {
      const response = await apiPost("/show_cart");
      if (response.status === 200) {
        setProducts(await response.json());
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error loading products", error);
      message.error("Could not load your cart");
    }
  };

  useEffect(() => {
    if (isLoggedIn) fetchProducts();
  }, [isLoggedIn]);

  // Save the change, then show what the database now holds.
  const changeCart = async (path, body) => {
    try {
      const response = await apiPost(path, body);
      if (response.status !== 200) {
        message.error(await response.text());
      }
      await fetchProducts();
    } catch (error) {
      console.error("Error updating cart", error);
      message.error("Error updating cart");
    }
  };

  const changeQuantity = (product, change) =>
    changeCart("/update_cart", {
      product_id: product.product_id,
      license: product.license,
      variant_id: product.variant_id,
      quantity: product.quantity + change,
    });

  const handleDeleteClick = (product) =>
    changeCart("/remove_from_cart", {
      product_id: product.product_id,
      license: product.license,
      variant_id: product.variant_id,
    });

  if (!isLoggedIn || products?.length === 0) {
    return (
      <div className="container page">
        <div className="page-title">
          <h1>Your cart</h1>
        </div>
        {isLoggedIn ? (
          <EmptyState
            title="Your cart is empty"
            text="Products you add will show up here."
            link="/deals"
            linkText="See the deals"
          />
        ) : (
          <EmptyState
            title="Log in to see your cart"
            text="Your cart is saved in your account."
            link="/login"
            linkText="Log in"
          />
        )}
      </div>
    );
  }

  const count = (products || []).reduce((sum, item) => sum + item.quantity, 0);
  const total = (products || []).reduce(
    (sum, item) => sum + priceNumber(item) * item.quantity,
    0,
  );

  return (
    <div className="container page">
      <div className="page-title">
        <h1>Your cart</h1>
      </div>
      {products && (
        <div className="with-summary">
          <div className="card shopping-cart">
            {products.map((product) => (
              <div
                className="item-row cart-product"
                key={`${product.product_id}-${product.license}-${product.variant_id}`}
              >
                <img
                  src={imageUrl(product.image)}
                  onError={showNoImage}
                  alt=""
                />
                <div>
                  <h3>{product.product_name}</h3>
                  {product.variant_name && (
                    <p className="muted">{product.variant_name}</p>
                  )}
                  <Price product={product} />
                  <div className="cart-product-actions">
                    <div className="stepper cart-product-quantity">
                      <button
                        type="button"
                        aria-label="Less"
                        disabled={product.quantity === 1}
                        onClick={() => changeQuantity(product, -1)}
                      >
                        <FiMinus />
                      </button>
                      <p>{product.quantity}</p>
                      <button
                        type="button"
                        aria-label="More"
                        disabled={product.quantity >= product.stock}
                        onClick={() => changeQuantity(product, 1)}
                      >
                        <FiPlus />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => handleDeleteClick(product)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <strong className="item-row-end">
                  {formatPrice(priceNumber(product) * product.quantity)}
                </strong>
              </div>
            ))}
          </div>

          <aside className="card summary">
            <h2>Summary</h2>
            <p className="summary-line">
              <span>Items</span>
              <span>{count}</span>
            </p>
            <p className="summary-line summary-total">
              <span>Total</span>
              <span>{formatPrice(total)}</span>
            </p>
            <button
              type="button"
              className="btn btn-block"
              onClick={() => navigate("/payment")}
            >
              Checkout
            </button>
          </aside>
        </div>
      )}
    </div>
  );
};

export default Cart;
