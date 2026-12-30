// ProductCard.jsx
import { Image, message } from "antd";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/productCard.css";
import { useData } from "./Datacontext";
import { API_URL, imageUrl } from "../config/config.js";
const ProductCard = ({ product }) => {
  const {
    isLoggedIn,
    customerData,
    setClickedProduct,
  } = useData();
  const { product_name, price, image } = product;
  const name = product_name;
  const navigate = useNavigate();
  const [isHovered, setIsHovered] = useState(false);

  const handleCardClick = () => {
    setClickedProduct(product);
    navigate("/productDetails");
  };

  const handleAddToCart = async () => {
    if (!isLoggedIn) {
      message.error("Please login to add to cart");
      return;
    }
    try {
      const response = await fetch(`${API_URL}/add_to_cart`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customer_phone: customerData[0].phone_number,
          products: [
            {
              product_id: product.product_id,
              license: product.shop_license,
              quantity: 1,
            },
          ],
        }),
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
  function truncateText(text, maxLength) {
    if (text.length > maxLength) {
      return text.substring(0, maxLength) + "...";
    }
    return text;
  }
  const handleHoverEnter = () => {
    setIsHovered(true);
  };
  const handleHoverLeave = () => {
    setIsHovered(false);
  };

  return (
    <div className="product-card">
      <div
        className="product-card-image"
        onMouseEnter={handleHoverEnter}
        onMouseLeave={handleHoverLeave}
      >
        {/* <img src={image} alt="" /> */}
        <Image width={280} src={imageUrl(image)} />
        {isHovered && (
          <div className="add-to-cart" onClick={handleAddToCart}>
            Add to Cart
          </div>
        )}
      </div>
      <div className="product-card-details" onClick={handleCardClick}>
        <h1>{truncateText(name, 25)}</h1>
        <h3>{price}</h3>
      </div>
    </div>
  );
};

export default ProductCard;
