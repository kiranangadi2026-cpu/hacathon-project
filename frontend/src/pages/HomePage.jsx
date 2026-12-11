import React from "react";
import { Link } from "react-router";

const HomePage = () => {
  return (
    <div className="min-h-screen w-full bg-[#fff9ef] flex flex-col items-center p-3">
      {/* Main Container */}
      <div className="w-full max-w-[360px] flex-1 min-h-0 bg-white rounded-[22px] shadow-[0_4px_20px_rgba(0,0,0,0.07)] p-3 flex flex-col">
        {/* Logo */}
        <div className="h-[62px] flex items-center justify-center shrink-0">
          <div className="flex items-center gap-1">
            <span className="text-2xl">🍔</span>
            <h1 className="text-[19px] font-extrabold tracking-tight text-[#29221c]">
              Bite<span className="text-[#f97316]">Reel</span>
            </h1>
          </div>
        </div>

        {/* Food Image */}
        <div className="w-full h-[55vh] max-h-[420px] min-h-[260px] overflow-hidden rounded-[16px]">
          <img
            src="https://images.unsplash.com/photo-1681270543584-8e541a1bb056?fm=jpg&q=60&w=3000&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D"
            alt="Delicious food"
            className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
          />
        </div>
      </div>

      {/* Bottom Buttons */}
      <div className="w-full max-w-[360px] flex flex-col gap-3 mt-4">
        {/* Register as User */}
        <Link to={"/user/register"}>
          <button
            className="w-full h-[50px] bg-[#ff7617] text-[#21170f] rounded-[12px] flex items-center justify-center gap-3 font-semibold text-[14px] shadow-sm
          transition-all duration-300 ease-out
          hover:bg-[#f5650b] hover:-translate-y-1 hover:shadow-lg hover:shadow-orange-200
          active:scale-[0.97]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            Register as User
          </button>
        </Link>

        {/* Register as Seller */}
        <Link to={"/seller/register"}>
          <button
            className="w-full h-[50px] bg-white text-[#21170f] rounded-[12px] border border-[#eee8df] flex items-center justify-center gap-3 font-semibold text-[14px] shadow-sm
          transition-all duration-300 ease-out
          hover:bg-orange-50 hover:border-orange-300 hover:-translate-y-1 hover:shadow-md
          active:scale-[0.97]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 9l1-5h16l1 5" />
              <path d="M4 9v11h16V9" />
              <path d="M4 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
              <path d="M9 20v-6h6v6" />
            </svg>
            Register as Seller
          </button>
        </Link>
      </div>
    </div>
  );
};

export default HomePage;
