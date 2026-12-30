import { Tag } from "antd";

const colors = {
  pending: "gold",
  confirmed: "blue",
  shipped: "purple",
  delivered: "green",
  cancelled: "red",
  returned: "volcano",
};

const StatusTag = ({ status }) => (
  <Tag color={colors[status]} className="capitalize">
    {status}
  </Tag>
);

export default StatusTag;
