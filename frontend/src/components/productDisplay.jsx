import React from "react";
import { CiFilter } from "react-icons/ci";
import { useNavigate } from "react-router-dom";
import "../styles/productDisplay.css";
import { useData } from "./Datacontext.jsx";
import Footer from "./footer.jsx";
import Header from "./header.jsx";
import ProductCard from "./productCard";
const ProductDisplay = () => {
  let products;
  const navigate = useNavigate();
  const {
    showProduct,
    setShowProduct,
    subcategoryClicked,
    setClickedSubcategory,
    subProducts,
    setsubProducts,
    searchText,
    setSearchText,
  } = useData();
  if (subcategoryClicked) {
    products = subProducts;
  } else {
    products = showProduct;
  }
  const handleBackButtonClick = () => {
    setShowProduct([]);
    setClickedSubcategory("");
    // setProductsundersubcategory([]);
    navigate("/");
  };
  return (
    <div className="product-display-outer">
      <Header />
      <div className="product-display-top">
        <button
          onClick={handleBackButtonClick}
          className="back-button-2 rounded"
        >
          Back
        </button>
        <h1>SEARCH RESULTS FOR &quot;{searchText}&quot;</h1>
        <div className="filter-search-result">
          <CiFilter />
          <p>FILTER</p>
        </div>
      </div>

      <div className="product-display">
        {products.length === 0 && <p>No products found</p>}
        {products.map((product) => (
          <ProductCard
            key={`${product.product_id}-${product.shop_license}`}
            product={product}
          />
        ))}
      </div>
      <Footer />
    </div>
  );
};

export default ProductDisplay;
