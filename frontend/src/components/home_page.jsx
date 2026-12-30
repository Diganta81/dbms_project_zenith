import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiGet } from "../config/api.js";
import { imageUrl } from "../config/config.js";
import { loadRecommended, loadViewed } from "../config/recommend.js";
import "../styles/home_page.css";
import { useData } from "./Datacontext.jsx";
import ProductGrid from "./ProductGrid.jsx";
import ProductRow from "./ProductRow.jsx";

// id is the category in the database.
const heroPhotos = [
  {
    id: 87,
    name: "Women's clothing",
    image:
      "images/anayna  Anarkali Pure Cotton Kurta With Trousers & Dupatta.jpg",
  },
  {
    id: 30,
    name: "Men's footwear",
    image: "images/U.S. Polo Assn. Men Navy Blue Capron 2.0 Sneakers.jpg",
  },
  {
    id: 51,
    name: "Home",
    image:
      "images/Homesake Brown & Black Matte Finish Table Lamp With Textured Jute Lampshade.jpg",
  },
];

const categoryTiles = [
  {
    id: 87,
    name: "Women's clothing",
    image: "images/KALINI Ethnic Motif Woven Design Zari Banarasi Saree.jpg",
  },
  {
    id: 21,
    name: "Men's clothing",
    image: "images/VOXATI Men Olive Green Solid Denim Jacket.jpg",
  },
  {
    id: 79,
    name: "Women's accessories",
    image:
      "images/Rubans Women Gold-Plated & White Pearl-Embellished Jewellery Set.jpg",
  },
  {
    id: 30,
    name: "Men's footwear",
    image:
      "images/LOUIS STITCH Men Rosewood Leatherette Formal Slip On Shoes Tassel Moccasins.jpg",
  },
  {
    id: 58,
    name: "Kids' clothing",
    image:
      "images/Minicult Kids Pack of 2 Mickey Mouse Printed Cotton T-shirt.jpg",
  },
  {
    id: 61,
    name: "Kids' footwear",
    image:
      "images/BAESD Kids Colourblocked Lightweight Lighting Style Sneakers.jpg",
  },
  {
    id: 41,
    name: "Watches and gadgets",
    image:
      "images/Fire-Boltt Hulk 1.78 inch Amoled Bluetooth Calling with 120 sports modes Smartwatch.jpg",
  },
  {
    id: 51,
    name: "Home",
    image:
      "images/CLAY CRAFT Set of 6 White Printed Bone China Cups 200 ml Each.jpg",
  },
];

const questions = [
  [
    "How do I create an account?",
    "Choose Log in, then Create an account. You need your name, an 11 digit phone number, an e-mail address and a password.",
  ],
  [
    "How do I place an order?",
    "Add products to your cart, open the cart and choose Checkout. Enter the delivery address and place the order. The total is paid from your Zenith balance.",
  ],
  [
    "Where do I see my orders and payments?",
    "Open your account. An order appears under Orders once the shop has confirmed it. Payments are listed right away.",
  ],
  [
    "How do I sell on Zenith?",
    "Open a shop with your license number. You can then add products, set discounts and confirm orders from your shop page.",
  ],
];

const HomePage = () => {
  const { isShopLoggedIn, isLoggedIn } = useData();
  const [deals, setDeals] = useState(null);

  useEffect(() => {
    const loadDeals = async () => {
      try {
        const response = await apiGet("/deals");
        setDeals(response.status === 200 ? await response.json() : []);
      } catch (error) {
        console.error("Error loading deals:", error);
        setDeals([]);
      }
    };
    loadDeals();
  }, []);

  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="hero-text">
            <h1>Fashion, beauty and home from hundreds of shops</h1>
            <p>
              Compare brands in one place, and pay less with the discounts the
              shops set themselves.
            </p>
            <div className="hero-buttons">
              <Link className="btn" to="/deals">
                See today&apos;s deals
              </Link>
              {!isLoggedIn && !isShopLoggedIn && (
                <Link className="btn btn-outline" to="/userSignup">
                  Create an account
                </Link>
              )}
            </div>
          </div>
          <div className="hero-photos">
            {heroPhotos.map(({ id, name, image }) => (
              <Link key={id} to={`/searchbar?category=${id}`}>
                <img src={imageUrl(image)} alt={name} />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="container home-section">
        <div className="page-title">
          <h2>Shop by category</h2>
        </div>
        <div className="category-tiles">
          {categoryTiles.map(({ id, name, image }) => (
            <Link
              key={id}
              className="category-tile"
              to={`/searchbar?category=${id}`}
            >
              <div>
                <img src={imageUrl(image)} alt="" loading="lazy" />
              </div>
              <h3>{name}</h3>
            </Link>
          ))}
        </div>
      </section>

      {isLoggedIn && (
        <ProductRow
          className="container home-section"
          title="Recommended for you"
          load={loadRecommended}
        />
      )}
      <ProductRow
        className="container home-section"
        title="Recently viewed"
        load={loadViewed}
      />

      {deals?.length !== 0 && (
        <section className="container home-section">
          <div className="page-title">
            <h2>Biggest discounts</h2>
            <Link className="text-link" to="/deals">
              See all deals
            </Link>
          </div>
          <ProductGrid products={deals?.slice(0, 8)} placeholders={8} />
        </section>
      )}

      {!isShopLoggedIn && (
        <section className="container home-section">
          <div className="sell-band">
            <div>
              <h2>Have a shop of your own?</h2>
              <p className="muted">
                List your products, set your discounts and manage orders on
                Zenith.
              </p>
            </div>
            <Link className="btn" to="/shopSignup">
              Open a shop
            </Link>
          </div>
        </section>
      )}

      <section className="container home-section">
        <div className="faq">
          <h2>Questions</h2>
          {questions.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
          <p className="muted mt-5">
            Something else? Write to{" "}
            <a className="text-link" href="mailto:shakshor123@gmail.com">
              shakshor123@gmail.com
            </a>
            .
          </p>
        </div>
      </section>
    </>
  );
};

export default HomePage;
