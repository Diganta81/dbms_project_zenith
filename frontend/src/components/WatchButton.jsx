import { message } from "antd";
import { useEffect, useState } from "react";
import { FiBell, FiCheck } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import { apiGet, apiPost } from "../config/api.js";
import { useData } from "./Datacontext.jsx";

// Asks for a notification when the product gets cheaper or is back in stock.
const WatchButton = ({ product, inStock }) => {
  const { isLoggedIn } = useData();
  const navigate = useNavigate();
  const [watching, setWatching] = useState(false);
  const { product_id, shop_license } = product;

  useEffect(() => {
    setWatching(false);
    if (!isLoggedIn) return undefined;
    let current = true;
    const load = async () => {
      try {
        const query = new URLSearchParams({ product_id, shop_license });
        const response = await apiGet(`/watch?${query}`);
        if (response.status === 200) {
          const result = await response.json();
          if (current) setWatching(result.watching);
        }
      } catch (error) {
        console.error("Error loading the product:", error);
      }
    };
    load();
    return () => {
      current = false;
    };
  }, [isLoggedIn, product_id, shop_license]);

  const toggle = async () => {
    if (!isLoggedIn) {
      message.info("Please log in to get notifications");
      navigate("/login");
      return;
    }
    try {
      const response = await apiPost("/watch", {
        product_id,
        shop_license,
        watching: !watching,
      });
      if (response.status === 200) {
        const result = await response.json();
        setWatching(result.watching);
        message.success(
          result.watching
            ? "We will notify you on this website"
            : "Notifications for this product are off",
        );
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error saving the choice:", error);
      message.error("Could not save your choice");
    }
  };

  let text = inStock ? "Notify me of a lower price" : "Notify me when in stock";
  if (watching) text = "You will be notified";
  return (
    <button
      type="button"
      className="compare-link"
      aria-pressed={watching}
      onClick={toggle}
    >
      {watching ? <FiCheck /> : <FiBell />} {text}
    </button>
  );
};

export default WatchButton;
