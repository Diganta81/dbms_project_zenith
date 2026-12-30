import { Form, Input, Rate, message } from "antd";
import { useEffect, useMemo, useState } from "react";
import { FiMinus, FiPlus } from "react-icons/fi";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { apiPost } from "../config/api.js";
import { imageUrl, showNoImage } from "../config/config.js";
import "../styles/product_details.css";
import { useData } from "./Datacontext.jsx";
import Price from "./Price.jsx";

const parseHtml = (html) =>
  new DOMParser().parseFromString(html || "", "text/html");

const textOf = (element) => element?.textContent.trim() || "";

// The database stores these as HTML from another site. Only the text is used,
// so nothing in it can run on our page.
const readDescription = (html) =>
  [...parseHtml(html).querySelectorAll("p, li")]
    .map(textOf)
    .filter((text, index, all) => text && all.indexOf(text) === index);

const readSpecification = (html) =>
  [...parseHtml(html).querySelectorAll(".index-row")]
    .map((row) => [
      textOf(row.querySelector(".index-rowKey")),
      textOf(row.querySelector(".index-rowValue")),
    ])
    .filter(([key, value]) => key && value && value !== "NA");

const ProductDetailsPage = () => {
  const { customerData, isLoggedIn, isShopLoggedIn } = useData();
  const { state } = useLocation();
  const navigate = useNavigate();
  const product = state?.product;
  const id = product?.product_id;
  const shop_license = product?.shop_license;

  const [form] = Form.useForm();
  const [reviews, setReviews] = useState([]);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setQuantity(1);
    setReviews([]);
    if (!id) return undefined;
    let current = true;
    const loadReviews = async () => {
      try {
        const response = await apiPost("/show_reviews", {
          product_id: id,
          shop_license,
        });
        if (response.status === 200) {
          const result = await response.json();
          if (current) setReviews(result);
        }
      } catch (error) {
        console.error("Error loading reviews:", error);
      }
    };
    loadReviews();
    return () => {
      current = false;
    };
  }, [id, shop_license]);

  const description = useMemo(
    () => readDescription(product?.description),
    [product],
  );
  const specification = useMemo(
    () => readSpecification(product?.specification),
    [product],
  );

  if (!id) return <Navigate to="/" replace />;

  const rating = reviews.length
    ? reviews.reduce((sum, review) => sum + Number(review.rating), 0) /
      reviews.length
    : 0;
  const inStock = product.availability !== false;

  const handleAddToCart = async () => {
    if (!isLoggedIn) {
      message.info("Please log in to add products to your cart");
      navigate("/login");
      return;
    }
    try {
      const response = await apiPost("/add_to_cart", {
        products: [{ product_id: id, license: shop_license, quantity }],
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

  const handleReview = async ({ rating: stars, opinion = "" }) => {
    try {
      const response = await apiPost("/make_review", {
        product_id: id,
        shop_license,
        opinion,
        rating: stars,
      });
      if (response.status === 200) {
        message.success("Review submitted");
        setReviews([
          ...reviews,
          { name: customerData[0].name, opinion, rating: stars },
        ]);
        form.resetFields();
      } else {
        message.error(
          response.status === 409
            ? "You already reviewed this product"
            : await response.text(),
        );
      }
    } catch (error) {
      console.error("Error submitting review:", error);
      message.error("Error submitting review");
    }
  };

  return (
    <div className="container page">
      <div className="product-top">
        <img
          className="product-photo"
          src={imageUrl(product.image)}
          onError={showNoImage}
          alt={product.product_name}
        />
        <div className="product-info">
          <p className="muted">{product.brand_name}</p>
          <h1>{product.product_name}</h1>
          <div className="product-rating">
            <Rate disabled allowHalf value={Math.round(rating * 2) / 2} />
            <span className="muted">
              {reviews.length
                ? `${rating.toFixed(1)} from ${reviews.length} ${reviews.length === 1 ? "review" : "reviews"}`
                : "No reviews yet"}
            </span>
          </div>
          <Price product={product} />
          {!isShopLoggedIn && (
            <div className="product-buy">
              <div className="stepper">
                <button
                  type="button"
                  aria-label="Less"
                  disabled={quantity === 1}
                  onClick={() => setQuantity(quantity - 1)}
                >
                  <FiMinus />
                </button>
                <p>{quantity}</p>
                <button
                  type="button"
                  aria-label="More"
                  onClick={() => setQuantity(quantity + 1)}
                >
                  <FiPlus />
                </button>
              </div>
              <button
                type="button"
                className="btn"
                disabled={!inStock}
                onClick={handleAddToCart}
              >
                {inStock ? "Add to cart" : "Out of stock"}
              </button>
            </div>
          )}

          {description.length > 0 && (
            <section className="product-text">
              <h2>About this product</h2>
              {description.length === 1 ? (
                <p>{description[0]}</p>
              ) : (
                <ul>
                  {description.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              )}
            </section>
          )}
          {specification.length > 0 && (
            <section className="product-text">
              <h2>Details</h2>
              <dl className="product-specs">
                {specification.map(([key, value]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      </div>

      <div className="product-reviews">
        <section>
          <h2>Reviews</h2>
          {reviews.length === 0 && (
            <p className="muted">Nobody has reviewed this product yet.</p>
          )}
          {reviews.map((review, index) => (
            <article className="review" key={index}>
              <Rate disabled value={Number(review.rating)} />
              <h3 className="reviewer-name">{review.name}</h3>
              <p>{review.opinion}</p>
            </article>
          ))}
        </section>

        {!isShopLoggedIn && (
          <section className="card">
            <h2>Write a review</h2>
            {isLoggedIn ? (
              <Form
                form={form}
                name="review"
                layout="vertical"
                requiredMark={false}
                onFinish={handleReview}
              >
                <Form.Item
                  name="rating"
                  label="Rating"
                  rules={[{ required: true, message: "Choose 1 to 5 stars" }]}
                >
                  <Rate />
                </Form.Item>
                <Form.Item name="opinion" label="Your opinion">
                  <Input.TextArea rows={3} maxLength={200} showCount />
                </Form.Item>
                <button type="submit" className="btn submit-review-form">
                  Submit review
                </button>
              </Form>
            ) : (
              <p>
                <Link className="text-link" to="/login">
                  Log in
                </Link>{" "}
                to share your opinion.
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

export default ProductDetailsPage;
