import { message } from "antd";
import { FiCheck, FiPlus } from "react-icons/fi";
import {
  MAX_COMPARED,
  isSame,
  toggleCompared,
  useCompared,
} from "../config/savedProducts.js";

const CompareButton = ({ product, className }) => {
  const active = useCompared().some((item) => isSame(item, product));
  return (
    <button
      type="button"
      className={className}
      aria-pressed={active}
      aria-label={`Compare ${product.product_name}`}
      onClick={() => {
        if (!toggleCompared(product)) {
          message.info(`You can compare at most ${MAX_COMPARED} products`);
        }
      }}
    >
      {active ? <FiCheck /> : <FiPlus />} Compare
    </button>
  );
};

export default CompareButton;
