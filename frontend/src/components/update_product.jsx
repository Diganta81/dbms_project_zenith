import { Form, InputNumber, Select, message } from "antd";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { apiPost } from "../config/api.js";
import { percentOff } from "../config/format.js";
import AuthCard from "./AuthCard.jsx";

export const saleOptions = [
  { value: true, label: "On sale" },
  { value: false, label: "Not on sale" },
];

// Only stock and discount belong to this shop. The name and brand are shared
// by every shop that sells the product.
const UpdateProductForm = () => {
  const navigate = useNavigate();
  const { product } = useLocation().state || {};

  const handleSubmit = async ({ availability, discount, stock }) => {
    try {
      const response = await apiPost("/shop/product_update", {
        product_id: product.id,
        availability,
        discount,
        // Unchanged stock is not sent: it may have been sold in the meantime.
        stock: stock === product.stock ? undefined : stock,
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
        initialValues={{
          availability: product.availability,
          stock: product.stock,
        }}
      >
        <Form.Item label="On sale" name="availability">
          <Select options={saleOptions} />
        </Form.Item>
        {!product.has_variants && (
          <Form.Item
            label="Number in stock"
            name="stock"
            rules={[{ required: true, message: "Enter how many you have" }]}
          >
            <InputNumber min={0} precision={0} />
          </Form.Item>
        )}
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
