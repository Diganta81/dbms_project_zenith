import { ClockCircleOutlined, ShoppingCartOutlined } from "@ant-design/icons";
import { Avatar, Card, List, Space, message } from "antd";
import React, { useEffect } from "react";
import { useData } from "./Datacontext.jsx";
import { imageUrl, showNoImage } from "../config/config.js";
import { apiPost } from "../config/api.js";

const OrderDetails = () => {
  const { orderHistory, setOrderHistory } = useData();

  useEffect(() => {
    const load = async () => {
      try {
        const response = await apiPost("/show_order_history");
        if (response.status === 200) {
          setOrderHistory(await response.json());
        } else {
          message.error(await response.text());
        }
      } catch (error) {
        console.error("Error loading history:", error);
        message.error("Could not load the history");
      }
    };
    load();
  }, []);
  const orders = orderHistory;
  return (
    <List
      itemLayout="vertical"
      dataSource={orders}
      renderItem={(order) => (
        <List.Item>
          <Card
            title={order.product_name}
            extra={`Quantity: ${order.quantity}`}
            style={{ width: "100%" }}
          >
            <List.Item.Meta
              avatar={
                <Avatar
                  src={
                    <img
                      src={imageUrl(order.image)}
                      onError={showNoImage}
                      alt=""
                    />
                  }
                />
              }
              description={`Brand: ${order.brand_name}`}
            />
            <Space direction="vertical">
              <div>Price: {order.price}</div>
              <div>License: {order.license}</div>
              <div>
                <ClockCircleOutlined /> Time:{" "}
                {new Date(order.time).toLocaleString()}
              </div>
            </Space>
            <div style={{ marginTop: "16px" }}>
              <ShoppingCartOutlined /> Product ID: {order.product_id}
            </div>
          </Card>
        </List.Item>
      )}
    />
  );
};

export default OrderDetails;
