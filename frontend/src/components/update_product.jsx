import { Form, InputNumber, Select, message } from "antd";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { apiPost } from "../config/api.js";
import { percentOff } from "../config/format.js";
import AuthCard from "./AuthCard.jsx";

export const stockOptions = [
  { value: true, label: "In stock" },
  { value: false, label: "Out of stock" },
];

// Only stock and discount belong to this shop. The name and brand are shared
// by every shop that sells the product.
const UpdateProductForm = () => {
  const navigate = useNavigate();
  const { product } = useLocation().state || {};

  const handleSubmit = async ({ availability, discount }) => {
    try {
      const response = await apiPost("/shop/product_update", {
        product_id: product.id,
        availability,
        discount,
      });
      if (response.status === 200) {
        message.success("Product updated successfully!");
        navigate("/shopProfile");
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error updating product:", error);
      message.error("Failed to update product. Please try again.");
    }
  };

  if (!product) return <Navigate to="/shopProfile" replace />;

  return (
    <AuthCard title="Edit product" text={product.product_name}>
      <Form
        name="product"
        layout="vertical"
        requiredMark={false}
        onFinish={handleSubmit}
        initialValues={{ availability: product.availability }}
      >
        <Form.Item label="Stock" name="availability">
          <Select options={stockOptions} />
        </Form.Item>
        <Form.Item
          label="New discount (%)"
          name="discount"
          extra={
            percentOff(product)
              ? `Now ${percentOff(product)}%. Leave empty to keep it.`
              : "No discount now."
          }
        >
          <InputNumber min={0} max={99} />
        </Form.Item>
        <div className="flex gap-3">
          <button type="submit" className="btn">
            Save
          </button>
          <Link className="btn btn-outline" to="/shopProfile">
            Cancel
          </Link>
        </div>
      </Form>
    </AuthCard>
  );
};

export default UpdateProductForm;
