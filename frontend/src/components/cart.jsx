import { message } from "antd";
import React, { useEffect, useState } from "react";
import { FiMinus } from "react-icons/fi";
import { GoPlus } from "react-icons/go";
import { MdDelete } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import "../styles/cart.css";
import { useData } from "./Datacontext.jsx";
import Footer from "./footer.jsx";
import Header from "./header.jsx";
import { imageUrl, showNoImage } from "../config/config.js";
import { apiPost } from "../config/api.js";
const Cart = () => {
  const Navigate = useNavigate();
  const { isLoggedIn, setTotalAmount } = useData();
  const [products, setProducts] = useState([]);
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

  const changeQuantity = (product, change) => {
    const quantity = product.quantity + change;
    if (quantity < 1) return;
    changeCart("/update_cart", {
      product_id: product.product_id,
      license: product.license,
      quantity,
    });
  };

  const handleDeleteClick = (product) => {
    changeCart("/remove_from_cart", {
      product_id: product.product_id,
      license: product.license,
    });
  };

  const handleCheckout = async () => {
    if (products.length === 0) {
      message.error("Your cart is empty");
      return;
    }
    try {
      const response = await apiPost("/checkout");
      if (response.status == 200) {
        const { total } = await response.json();
        setTotalAmount(total);
        Navigate("/payment");
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error during checkout:", error);
    }
  };

  if (isLoggedIn == false) {
    return (
      <div>
        <h1>Please login to view your cart</h1>
      </div>
    );
  } else {
    return (
      <div className="cart-page">
        <Header />
        <div className="shopping-cart">
          <h1>Your cart</h1>
          <div className="shopping-cart-inner">
            {products.map((product) => (
              <div
                className="cart-product"
                key={`${product.product_id}-${product.license}`}
              >
                <div className="cart-product-left">
                  <div className="cart-product-image">
                    <img
                      src={imageUrl(product.image)}
                      onError={showNoImage}
                      alt=""
                    />
                  </div>
                </div>
                <div className="cart-product-middle">
                  <h2 className="items">{product.product_name}</h2>
                  <div className="cart-product-quantity items">
                    <button onClick={() => changeQuantity(product, -1)}>
                      <FiMinus />
                    </button>

                    <p>{product.quantity}</p>
                    <button onClick={() => changeQuantity(product, 1)}>
                      <GoPlus />
                    </button>
                  </div>
                </div>
                <div className="cart-product-right">
                  <MdDelete
                    className="items"
                    onClick={() => handleDeleteClick(product)}
                  />
                  <p className="items">Rs.{product.discounted_price}</p>
                </div>
              </div>
            ))}
          </div>
          {/* <div>
          <button onClick={handleCheckout}>Checkout</button>
        </div> */}
        </div>
        <div className="cart-checkout">
          <button onClick={handleCheckout}>Check Out</button>
        </div>
        <Footer />
      </div>
    );
  }
};

export default Cart;
