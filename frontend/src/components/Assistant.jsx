import { Drawer } from "antd";
import { useEffect, useRef, useState } from "react";
import { FiMessageCircle, FiSend } from "react-icons/fi";
import { Link } from "react-router-dom";
import { apiPost } from "../config/api.js";
import { imageUrl, showNoImage } from "../config/config.js";
import { formatPrice, priceNumber } from "../config/format.js";
import "../styles/assistant.css";
import Price from "./Price.jsx";

const examples = [
  "A cotton shirt under Rs. 700",
  "What can I wear to a wedding?",
  "A gift under Rs. 500",
];

// What the assistant said, with the products, so "the second one" is clear.
const toText = ({ text, products = [] }) =>
  [
    text,
    ...products.map(
      (product, index) =>
        `${index + 1}. ${product.product_name}, ${formatPrice(priceNumber(product))}`,
    ),
  ].join("\n");

// The products of all answers, the newest first and each one once.
const shownProducts = (messages) => {
  const shown = new Map();
  for (const { products = [] } of [...messages].reverse()) {
    for (const { product_id, shop_license } of products) {
      const key = `${product_id}-${shop_license}`;
      if (!shown.has(key)) shown.set(key, { product_id, shop_license });
    }
  }
  return [...shown.values()].slice(0, 12);
};

const Assistant = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [waiting, setWaiting] = useState(false);
  const last = useRef(null);
  const input = useRef(null);

  // Shows the start of a new answer, not its end.
  useEffect(() => {
    last.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [messages, waiting]);

  const ask = async (text) => {
    if (!text.trim() || waiting) return;
    const asked = [...messages, { role: "user", text: text.trim() }];
    setMessages(asked);
    setQuestion("");
    setWaiting(true);
    let reply;
    try {
      const response = await apiPost("/assistant", {
        messages: asked
          .filter((message) => !message.failed)
          .slice(-9)
          .map((message) => ({ role: message.role, text: toText(message) })),
        shown: shownProducts(messages),
      });
      if (response.status === 200) {
        const { answer, products } = await response.json();
        reply = { role: "assistant", text: answer, products };
      } else {
        const problem = await response.text();
        reply = { role: "assistant", text: problem, failed: true };
      }
    } catch (error) {
      console.error("Error asking the assistant:", error);
      reply = {
        role: "assistant",
        text: "The assistant could not be reached. Check your connection and try again.",
        failed: true,
      };
    }
    setMessages([...asked, reply]);
    setWaiting(false);
    input.current?.focus();
  };

  // On a phone the chat covers the whole page.
  const showPage = () => {
    if (window.matchMedia("(max-width: 640px)").matches) setOpen(false);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          className="btn assistant-open"
          onClick={() => setOpen(true)}
        >
          <FiMessageCircle /> Ask for advice
        </button>
      )}
      <Drawer
        title="Shopping assistant"
        rootClassName="assistant"
        open={open}
        onClose={() => setOpen(false)}
        mask={false}
        width="min(420px, 100vw)"
        afterOpenChange={(isOpen) => isOpen && input.current?.focus()}
        footer={
          <form
            className="assistant-form"
            onSubmit={(event) => {
              event.preventDefault();
              ask(question);
            }}
          >
            <input
              ref={input}
              type="text"
              maxLength={500}
              aria-label="Your question"
              placeholder="What are you looking for?"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
            />
            <button
              type="submit"
              className="btn"
              aria-label="Send"
              disabled={waiting || !question.trim()}
            >
              <FiSend />
            </button>
            <p className="muted">
              Google Gemini writes the answers and can make mistakes. Do not
              share personal information.
            </p>
          </form>
        }
      >
        {messages.length === 0 && (
          <div className="assistant-start">
            <p>
              Tell me what you need, in English or Bangla. I look for it in all
              shops on Zenith.
            </p>
            {examples.map((example) => (
              <button
                key={example}
                type="button"
                className="btn btn-outline btn-small"
                onClick={() => ask(example)}
              >
                {example}
              </button>
            ))}
          </div>
        )}
        <div aria-live="polite">
          {messages.map((message, index) => (
            <div
              key={index}
              ref={index === messages.length - 1 ? last : undefined}
              className={`assistant-message is-${message.role}`}
            >
              <p>{message.text}</p>
              {message.products?.map((product) => (
                <Link
                  key={`${product.product_id}-${product.shop_license}`}
                  className="assistant-product"
                  to="/productDetails"
                  state={{ product }}
                  replace={false}
                  onClick={showPage}
                >
                  <img
                    src={imageUrl(product.image)}
                    onError={showNoImage}
                    alt=""
                  />
                  <span>
                    <strong>{product.product_name}</strong>
                    <Price product={product} />
                    {product.reason && (
                      <span className="muted">{product.reason}</span>
                    )}
                  </span>
                </Link>
              ))}
            </div>
          ))}
          {waiting && (
            <p className="assistant-waiting muted">Looking for products…</p>
          )}
        </div>
      </Drawer>
    </>
  );
};

export default Assistant;
