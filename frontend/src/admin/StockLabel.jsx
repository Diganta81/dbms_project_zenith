import { Tag } from "antd";

const StockLabel = ({ stock, limit }) => {
  if (stock === 0) return <Tag color="red">Out of stock</Tag>;
  if (stock <= limit) return <Tag color="gold">{stock} left, low</Tag>;
  return <span>{stock}</span>;
};

export default StockLabel;
