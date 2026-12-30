import { Form, Input, Select, message } from "antd";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiPost } from "../config/api.js";
import { imageUrl, showNoImage } from "../config/config.js";
import { formatPrice, priceNumber } from "../config/format.js";
import "../styles/cart.css";
import { useData } from "./Datacontext.jsx";
import divisions from "./division.jsx";
import EmptyState from "./EmptyState.jsx";

const names = (list) => list.map(({ name }) => ({ value: name, label: name }));

const Checkout = () => {
  const navigate = useNavigate();
  const { customerData, setCustomerData, totalAmount, setTotalAmount } =
    useData();
  const [products, setProducts] = useState();
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();
  const division = Form.useWatch("division", form);
  const districts =
    divisions.find(({ name }) => name === division)?.districts || [];
  const customer = customerData[0];

  useEffect(() => {
    const load = async () => {
      try {
        const [cart, checkout] = await Promise.all([
          apiPost("/show_cart"),
          apiPost("/checkout"),
        ]);
        if (cart.status === 200 && checkout.status === 200) {
          setTotalAmount((await checkout.json()).total);
          setProducts(await cart.json());
        } else {
          message.error("Could not load your order");
        }
      } catch (error) {
        console.error("Error loading products", error);
        message.error("Could not load your order");
      }
    };
    load();
  }, [setTotalAmount]);

  const handleFormSubmit = async (values) => {
    setSaving(true);
    try {
      const response = await apiPost("/confirm_order", {
        billing_address: [
          values.address,
          values.district,
          values.division,
        ].join(", "),
      });
      if (response.status === 200) {
        const { balance } = await response.json();
        setCustomerData([{ ...customer, balance }]);
        message.success("Order placed");
        navigate("/orderHistory");
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error confirming order:", error);
      message.error("Error confirming order");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container page">
      <div className="page-title">
        <h1>Checkout</h1>
      </div>
      {products?.length === 0 && (
        <EmptyState
          title="Your cart is empty"
          text="Add a product before you check out."
          link="/deals"
          linkText="See the deals"
        />
      )}
      {products?.length > 0 && (
        <div className="with-summary">
          <div className="card">
            <h2>Delivery address</h2>
            <Form
              form={form}
              name="checkout"
              layout="vertical"
              requiredMark={false}
              onFinish={handleFormSubmit}
              initialValues={{
                fullName: customer.name,
                phoneNumber: customer.phone_number,
              }}
            >
              <div className="form-grid">
                <Form.Item
                  label="Full name"
                  name="fullName"
                  rules={[{ required: true, message: "Enter your name" }]}
                >
                  <Input autoComplete="name" />
                </Form.Item>
                <Form.Item
                  label="Phone number"
                  name="phoneNumber"
                  rules={[
                    { required: true, message: "Enter your phone number" },
                  ]}
                >
                  <Input autoComplete="tel" />
                </Form.Item>
                <Form.Item
                  className="wide"
                  label="Address"
                  name="address"
                  rules={[{ required: true, message: "Enter your address" }]}
                >
                  <Input.TextArea
                    rows={2}
                    maxLength={150}
                    placeholder="House, road, area"
                  />
                </Form.Item>
                <Form.Item
                  label="Division"
                  name="division"
                  rules={[{ required: true, message: "Choose a division" }]}
                >
                  <Select
                    options={names(divisions)}
                    onChange={() => form.setFieldValue("district", undefined)}
                  />
                </Form.Item>
                <Form.Item
                  label="District"
                  name="district"
                  rules={[{ required: true, message: "Choose a district" }]}
                >
                  <Select disabled={!division} options={names(districts)} />
                </Form.Item>
              </div>
              <button type="submit" className="btn" disabled={saving}>
                Place order for {formatPrice(totalAmount)}
              </button>
            </Form>
          </div>

          <aside className="card summary">
            <h2>Your order</h2>
            <div>
              {products.map((product) => (
                <div
                  className="item-row"
                  key={`${product.product_id}-${product.license}-${product.variant_id}`}
                >
                  <img
                    src={imageUrl(product.image)}
                    onError={showNoImage}
                    alt=""
                  />
                  <div>
                    <h3>{product.product_name}</h3>
                    <p className="muted">
                      {product.variant_name && `${product.variant_name}, `}
                      quantity {product.quantity}
                    </p>
                  </div>
                  <span className="item-row-end">
                    {formatPrice(priceNumber(product) * product.quantity)}
                  </span>
                </div>
              ))}
            </div>
            <p className="summary-line summary-total">
              <span>Total</span>
              <span>{formatPrice(totalAmount)}</span>
            </p>
            <p className="summary-line muted">
              <span>Your balance</span>
              <span>{formatPrice(customer.balance)}</span>
            </p>
          </aside>
        </div>
      )}
    </div>
  );
};

export default Checkout;
