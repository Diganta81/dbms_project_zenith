import { Button, Form, Input, Select, message } from "antd";
import React from "react";
import {
  Navigate as Redirect,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { API_URL } from "../config/config.js";
const UpdateProductForm = () => {
  const Navigate = useNavigate();
  const location = useLocation();
  const { product, license_no } = location.state || {};

  // Only stock and discount belong to this shop. The name and brand are
  // shared by every shop that sells the product.
  const handleSubmit = async ({ availability, discount }) => {
    try {
      const response = await fetch(`${API_URL}/shop/product_update`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          product_id: product.id,
          license_no,
          availability,
          discount,
        }),
      });
      if (response.status === 200) {
        message.success("Product updated successfully!");
        Navigate("/shopProfile");
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error updating product:", error);
      message.error("Failed to update product. Please try again.");
    }
  };

  if (!product) return <Redirect to="/shopProfile" replace />;

  return (
    <Form
      onFinish={handleSubmit}
      layout="vertical"
      initialValues={{ availability: product.availability }}
    >
      <h2>{product.product_name}</h2>
      <Form.Item label="Availability" name="availability">
        <Select
          options={[
            { value: true, label: "In stock" },
            { value: false, label: "Out of stock" },
          ]}
        />
      </Form.Item>
      <Form.Item label="Discount (%)" name="discount">
        <Input
          type="number"
          min={0}
          max={99}
          placeholder={product.discount || "No discount"}
        />
      </Form.Item>
      <Form.Item>
        <Button type="primary" htmlType="submit">
          Update
        </Button>
      </Form.Item>
    </Form>
  );
};

export default UpdateProductForm;
