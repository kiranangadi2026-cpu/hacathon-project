import { useLocation, useNavigate } from "react-router";

const Navbar = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const activeSection = pathname.startsWith("/reels")
    ? "reels"
    : pathname.startsWith("/orders")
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
            onClick={() => navigate("/reels")}
            className={getButtonClassName("reels")}
            aria-current={activeSection === "reels" ? "page" : undefined}
          >
            <i className={`ri-home-5-${activeSection === "reels" ? "fill" : "line"} text-xl`}></i>
            <span className="text-[10px]">Reels</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/orders")}
            className={getButtonClassName("orders")}
            aria-current={activeSection === "orders" ? "page" : undefined}
          >
            <i className={`ri-shopping-cart-${activeSection === "orders" ? "fill" : "line"} text-xl`}></i>
            <span className="text-[10px]">Orders</span>
          </button>

          <button
            type="button"
            onClick={() =>
              navigate(
                pathname.startsWith("/seller/")
                  ? "/seller/profile"
                  : "/user/profile",
              )
            }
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