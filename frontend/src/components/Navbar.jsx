import { useLocation, useNavigate } from "react-router";

const Navbar = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const isSeller = pathname.startsWith("/seller/");
  const activeSection = pathname.startsWith("/reels") ||
    pathname.startsWith("/seller/reels")
    ? "reels"
    : pathname.startsWith("/ai") || pathname.startsWith("/seller/ai")
      ? "ai"
      : pathname.startsWith("/orders") || pathname.startsWith("/seller/orders")
      ? "orders"
      : pathname.startsWith("/user/profile") ||
          pathname.startsWith("/seller/profile")
        ? "profile"
        : null;

  const getButtonClassName = (section) =>
    `flex flex-col items-center gap-1 rounded-xl px-4 py-1 ${
      activeSection === section
        ? "bg-[#fff0e5] text-[#d17a45] font-semibold"
        : "text-gray-500"
    }`;

  return (
    <div>
        <div className="fixed bottom-0 border-none left-0 right-0 px-0 pb-0 pt-0 bg-[#fffaf0] z-50">
        <div className="bg-white border border-[#f3eadc] shadow-sm rounded-2xl flex items-center justify-around py-2">
          <button
            type="button"
            onClick={() => navigate(isSeller ? "/seller/reels" : "/reels")}
            className={getButtonClassName("reels")}
            aria-current={activeSection === "reels" ? "page" : undefined}
          >
            <i className={`ri-home-5-${activeSection === "reels" ? "fill" : "line"} text-xl`}></i>
            <span className="text-[10px]">Reels</span>
          </button>

          <button
            type="button"
            onClick={() => navigate(isSeller ? "/seller/ai" : "/ai")}
            className={getButtonClassName("ai")}
            aria-current={activeSection === "ai" ? "page" : undefined}
          >
            <i className="ri-sparkling-2-line text-xl"></i>
            <span className="text-[10px]">AI</span>
          </button>

          <button
            type="button"
            onClick={() => navigate(isSeller ? "/seller/orders" : "/orders")}
            className={getButtonClassName("orders")}
            aria-current={activeSection === "orders" ? "page" : undefined}
          >
            <i className={`ri-shopping-cart-${activeSection === "orders" ? "fill" : "line"} text-xl`}></i>
            <span className="text-[10px]">Orders</span>
          </button>

          <button
            type="button"
            onClick={() => navigate(isSeller ? "/seller/profile" : "/user/profile")}
            className={getButtonClassName("profile")}
            aria-current={activeSection === "profile" ? "page" : undefined}
          >
            <i className="ri-user-3-fill text-xl"></i>
            <span className="text-[10px]">Profile</span>
          </button>
        </div>
      </div>
    </div>
  )
}

export default Navbar