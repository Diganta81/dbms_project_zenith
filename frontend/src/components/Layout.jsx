import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Assistant from "./Assistant.jsx";
import CompareBar from "./CompareBar.jsx";
import Footer from "./footer.jsx";
import Header from "./header.jsx";

// Header and footer around every page. Pages only return their own content.
const Layout = () => {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, search]);

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CompareBar />
      <Assistant />
    </div>
  );
};

export default Layout;
