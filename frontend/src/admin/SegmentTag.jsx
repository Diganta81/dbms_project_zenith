import { Tag } from "antd";
import { segments } from "./segments.js";

const SegmentTag = ({ segment }) => (
  <Tag color={segments[segment].color}>{segments[segment].label}</Tag>
);

export default SegmentTag;
