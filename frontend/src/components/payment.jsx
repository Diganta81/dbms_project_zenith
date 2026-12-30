import {
  Avatar,
  Button,
  Collapse,
  Form,
  Input,
  List,
  Select,
  Typography,
  message,
} from "antd";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useData } from "./Datacontext.jsx";
import { imageUrl, showNoImage } from "../config/config.js";
import divisions from "./division";
import { apiPost } from "../config/api.js";

const { Panel } = Collapse;
const { Option } = Select;

const { Title } = Typography;

const CheckoutCollapse = () => {
  const Navigate = useNavigate();
  const { customerData, setCustomerData, totalAmount, setTotalAmount } =
    useData();
  const [products, setProducts] = useState([]);
  const getProducts = async () => {
    try {
      const response = await apiPost("/show_cart");
      if (response.status === 200) setProducts(await response.json());
      const checkout = await apiPost("/checkout");
      if (checkout.status === 200) {
        setTotalAmount((await checkout.json()).total);
      }
    } catch (error) {
      console.error("Error loading products", error);
    }
  };

  useEffect(() => {
    getProducts();
  }, []);
  const [formData, setFormData] = useState({
    fullName: "",
    phoneNumber: "",
    address: "",
    division: "",
    district: "",
  });

  const [form] = Form.useForm();
  const districts =
    divisions.find(({ name }) => name === formData.division)?.districts || [];

  const handleInputChange = (name, value) => {
    setFormData({ ...formData, [name]: value });
  };

  const handleFormSubmit = async () => {
    try {
      const response = await apiPost("/confirm_order", {
        billing_address: [
          formData.address,
          formData.district,
          formData.division,
        ].join(", "),
      });

      if (response.status === 200) {
        const { balance } = await response.json();
        setCustomerData([{ ...customerData[0], balance }]);
        message.success("Order confirmed");
        Navigate("/");
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error confirming order:", error);
    }

    // You can perform further actions with form data here, such as submitting to a server
  };

  return (
    <Collapse accordion>
      <Panel header="Checkout" key="1">
        <Form form={form} layout="vertical" onFinish={handleFormSubmit}>
          <Form.Item
            label="Full Name"
            name="fullName"
            rules={[{ required: true, message: "Full Name is required" }]}
          >
            <Input
              value={formData.fullName}
              onChange={(e) => handleInputChange("fullName", e.target.value)}
            />
          </Form.Item>
          <Form.Item
            label="Phone Number"
            name="phoneNumber"
            rules={[{ required: true, message: "Phone Number is required" }]}
          >
            <Input
              value={formData.phoneNumber}
              onChange={(e) => handleInputChange("phoneNumber", e.target.value)}
            />
          </Form.Item>
          <Form.Item
            label="Address"
            name="address"
            rules={[{ required: true, message: "Address is required" }]}
          >
            <Input.TextArea
              value={formData.address}
              onChange={(e) => handleInputChange("address", e.target.value)}
            />
          </Form.Item>
          <Form.Item
            label="Division"
            name="division"
            rules={[{ required: true, message: "Division is required" }]}
          >
            <Select
              value={formData.division}
              onChange={(value) => {
                setFormData({ ...formData, division: value, district: "" });
                form.setFieldsValue({ district: undefined });
              }}
            >
              {divisions.map(({ name }) => (
                <Option key={name} value={name}>
                  {name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            label="District"
            name="district"
            rules={[{ required: true, message: "District is required" }]}
          >
            <Select
              value={formData.district}
              onChange={(value) => handleInputChange("district", value)}
            >
              {districts.map(({ name }) => (
                <Option key={name} value={name}>
                  {name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit">
              Submit
            </Button>
          </Form.Item>
        </Form>
      </Panel>
      <Panel header="Product List" key="2">
        <List
          itemLayout="horizontal"
          dataSource={products}
          renderItem={(product) => (
            <List.Item>
              <List.Item.Meta
                avatar={
                  <Avatar
                    src={
                      <img
                        src={imageUrl(product.image)}
                        onError={showNoImage}
                        alt=""
                      />
                    }
                  />
                }
                title={product.product_name}
                description={`Quantity: ${product.quantity}, Price: ${product.price}, Discounted Price: ${product.discounted_price}, Discount: ${product.discount}`}
              />
            </List.Item>
          )}
        />
        <Title level={4}>Total Amount: Rs.{totalAmount}</Title>
      </Panel>
    </Collapse>
  );
};

export default CheckoutCollapse;
