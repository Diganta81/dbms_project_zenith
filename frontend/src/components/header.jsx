import { Popover, message } from "antd";
import { useEffect, useState } from "react";
import { BiLogOut } from "react-icons/bi";
import { FiChevronDown, FiShoppingBag, FiUser } from "react-icons/fi";
import { IoSearch } from "react-icons/io5";
import { Link, NavLink, useNavigate, useSearchParams } from "react-router-dom";
import { apiGet } from "../config/api.js";
import "../styles/header.css";
import CategoryMenu from "./categoryMenu.jsx";
import { useData } from "./Datacontext.jsx";
import NotificationBell from "./NotificationBell.jsx";

const Header = () => {
  const {
    isLoggedIn,
    isShopLoggedIn,
    adminName,
    categoryData,
    setCategoryData,
    endSession,
  } = useData();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const query = params.get("q") || "";
  const [searchTerm, setSearchTerm] = useState(query);
  const [menuOpen, setMenuOpen] = useState(false);

  // Keep the box in step with the page, also when going back.
  useEffect(() => setSearchTerm(query), [query]);

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const response = await apiGet("/");
        if (response.status === 200) setCategoryData(await response.json());
      } catch (error) {
        console.error("Error loading categories:", error);
      }
    };
    loadCategories();
  }, [setCategoryData]);

  const handleSearch = (event) => {
    event.preventDefault();
    const text = searchTerm.trim();
    if (text) navigate(`/searchbar?q=${encodeURIComponent(text)}`);
  };

  let account = "/customerProfile";
  if (isShopLoggedIn) account = "/shopProfile";
  if (adminName) account = "/admin";

  const handleLogout = () => {
    endSession();
    message.success("Logged out successfully");
    navigate("/");
  };

  return (
    <header className="site-header">
      <div className="container">
        <Link to="/" className="header-logo" aria-label="Zenith home">
          <img src="/project_logo.png" alt="Zenith" />
        </Link>

        <nav className="header-links">
          <Popover
            trigger="click"
            placement="bottomLeft"
            open={menuOpen}
            onOpenChange={setMenuOpen}
            content={
              <CategoryMenu
                categories={categoryData}
                onSelect={() => setMenuOpen(false)}
              />
            }
          >
            <button type="button">
              Categories <FiChevronDown />
            </button>
          </Popover>
          <NavLink to="/deals">Deals</NavLink>
        </nav>

        <form className="header-search" role="search" onSubmit={handleSearch}>
          <input
            type="text"
            placeholder="Search products"
            aria-label="Search products"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
          <button type="submit" aria-label="Search">
            <IoSearch />
          </button>
        </form>

        <div className="header-icons">
          {isLoggedIn && <NotificationBell />}
          {isLoggedIn && (
            <Link to="/cart" aria-label="Cart" title="Cart">
              <FiShoppingBag />
            </Link>
          )}
          {isLoggedIn || isShopLoggedIn || adminName ? (
            <>
              <Link to={account} aria-label="My account" title="My account">
                <FiUser />
              </Link>
              <button
                type="button"
                className="header-user"
                onClick={handleLogout}
                aria-label="Log out"
                title="Log out"
              >
                <BiLogOut />
              </button>
            </>
          ) : (
            <Link className="btn btn-small" to="/login">
              Log in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
