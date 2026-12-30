import { Link } from "react-router-dom";
import "../styles/footer.css";

const Footer = () => (
  <footer className="site-footer">
    <div className="container">
      <div className="footer-about">
        <img src="/project_logo.png" alt="Zenith" />
        <p>Clothing, accessories, beauty and home, from hundreds of shops.</p>
      </div>
      <nav>
        <h2>Shop</h2>
        <Link to="/">Home</Link>
        <Link to="/deals">Deals</Link>
        <Link to="/cart">Cart</Link>
      </nav>
      <nav>
        <h2>Account</h2>
        <Link to="/customerProfile">Profile</Link>
        <Link to="/orderHistory">Orders</Link>
        <Link to="/paymentHistory">Payments</Link>
      </nav>
      <nav>
        <h2>Sell on Zenith</h2>
        <Link to="/shopSignup">Open a shop</Link>
        <Link to="/login?as=shop">Shop login</Link>
      </nav>
    </div>
  </footer>
);

export default Footer;
