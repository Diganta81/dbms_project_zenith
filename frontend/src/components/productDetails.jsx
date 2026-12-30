import { Form, Input, Radio, Rate, message } from "antd";
import { useEffect, useMemo, useState } from "react";
import { FiMinus, FiPlus } from "react-icons/fi";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { apiGet, apiPost } from "../config/api.js";
import { imageUrl, showNoImage } from "../config/config.js";
import { isInStock, priceNumber } from "../config/format.js";
import { readDescription, readSpecification } from "../config/html.js";
import {
  loadBoughtTogether,
  loadSimilar,
  loadViewed,
} from "../config/recommend.js";
import { addViewed } from "../config/savedProducts.js";
import "../styles/product_details.css";
import CompareButton from "./CompareButton.jsx";
import { useData } from "./Datacontext.jsx";
import Price from "./Price.jsx";
import ProductRow from "./ProductRow.jsx";
import WatchButton from "./WatchButton.jsx";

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
  const [options, setOptions] = useState({ images: [], variants: [] });
  const [variantId, setVariantId] = useState();
  const [photo, setPhoto] = useState(); // the main image when empty

  useEffect(() => {
    setQuantity(1);
    setReviews([]);
    setOptions({ images: [], variants: [] });
    setVariantId(undefined);
    setPhoto(undefined);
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
    const loadOptions = async () => {
      try {
        const query = new URLSearchParams({ product_id: id, shop_license });
        const response = await apiGet(`/product_options?${query}`);
        if (response.status === 200) {
          const result = await response.json();
          if (current) setOptions(result);
        }
      } catch (error) {
        console.error("Error loading the options:", error);
      }
    };
    loadReviews();
    loadOptions();
    return () => {
      current = false;
    };
  }, [id, shop_license]);

  useEffect(() => {
    if (!product) return;
    addViewed(product);
    // A suggestion opens on the same page, so Layout does not scroll up.
    window.scrollTo(0, 0);
  }, [product]);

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
  const { images, variants } = options;
  const variant = variants.find((item) => item.id === variantId);
  // The number in "product" can be old, so prefer the one just loaded.
  const stock = variant ? variant.stock : (options.stock ?? product.stock);
  const inStock = isInStock({ availability: product.availability, stock });
  const shown = variant?.price_extra
    ? {
        price: Number(product.price.replace(/\D/g, "")) + variant.price_extra,
        discounted_price: priceNumber(product) + variant.price_extra,
      }
    : product;

  const handleAddToCart = async () => {
    if (!isLoggedIn) {
      message.info("Please log in to add products to your cart");
      navigate("/login");
      return;
    }
    if (variants.length && !variant) {
      message.info("Please choose an option first");
      return;
    }
    try {
      const response = await apiPost("/add_to_cart", {
        products: [
          {
            product_id: id,
            license: shop_license,
            variant_id: variantId,
            quantity,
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
        <div>
          <img
            key={photo}
            className="product-photo"
            src={imageUrl(photo || product.image)}
            onError={showNoImage}
            alt={product.product_name}
          />
          {images.length > 0 && (
            <div className="product-gallery">
              {[product.image, ...images].map((image, index) => (
                <button
                  key={image}
                  type="button"
                  aria-label={`Photo ${index + 1}`}
                  className={(photo || product.image) === image ? "active" : ""}
                  onClick={() => setPhoto(image)}
                >
                  <img src={imageUrl(image)} onError={showNoImage} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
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
          <Price product={shown} />
          {variants.length > 0 && (
            <div className="product-variants">
              <h2>Options</h2>
              <Radio.Group
                optionType="button"
                value={variantId}
                onChange={(event) => {
                  setVariantId(event.target.value);
                  setQuantity(1);
                }}
                options={variants.map(({ id: value, name, stock: left }) => ({
                  value,
                  label: name,
                  disabled: left === 0,
                }))}
              />
            </div>
          )}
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
                  disabled={!inStock || quantity >= stock}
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

          <div className="product-links">
            <CompareButton product={product} className="compare-link" />
            {!isShopLoggedIn && (
              <WatchButton product={product} inStock={inStock} />
            )}
          </div>

          {inStock && stock <= 5 && (
            <p className="product-stock">Only {stock} left in stock</p>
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

      <ProductRow
        className="product-suggestions"
        title="Frequently bought together"
        load={loadBoughtTogether}
        product={product}
      />
      <ProductRow
        className="product-suggestions"
        title="Similar products"
        load={loadSimilar}
        product={product}
      />
      <ProductRow
        className="product-suggestions"
        title="Recently viewed"
        load={loadViewed}
        product={product}
      />
    </div>
  );
};

export default ProductDetailsPage;
