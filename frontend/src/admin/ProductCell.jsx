import { imageUrl, showNoImage } from "../config/config.js";

const ProductCell = ({ image, name, detail }) => (
  <div className="product-cell">
    <img src={imageUrl(image)} onError={showNoImage} alt="" loading="lazy" />
    <div>
      <p>{name}</p>
      {detail && <p className="muted">{detail}</p>}
    </div>
  </div>
);

export default ProductCell;
