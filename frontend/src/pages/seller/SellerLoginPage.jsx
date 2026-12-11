import { Link, useNavigate } from "react-router";
import {
  RiArrowLeftLine,
  RiMailLine,
  RiLockPasswordLine,
  RiRestaurant2Line,
} from "@remixicon/react";
import axios from "axios";
import { useState } from "react";

const SellerLoginPage = () => {
  const navigate = useNavigate();

  const [sellerData, setSellerData] = useState({
    email: "",
    password: "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;

    setSellerData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/auth/seller-login`,
        sellerData,
        { withCredentials: true },
      );

      setSellerData({
        email: "",
        password: "",
      });
      navigate("/seller/profile");
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        alert("Invalid email and password");
        return;
      }

      const message = axios.isAxiosError(error)
        ? error.response?.data?.message
        : undefined;
      alert(message || "Unable to Login. Please try again.");
    } 
  };

  const handleGoBack = () => {
    if (window.history.state?.idx > 0) {
      navigate(-1);
      return;
    }

    navigate("/");
  };

  return (
    <div className="min-h-screen bg-[#FFF8EC] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-[400px]">
        {/* Go Back */}
        <button
          onClick={handleGoBack}
          className="flex items-center gap-2 text-sm text-gray-600 hover:text-[#F36B13] transition-colors mb-10"
        >
          <RiArrowLeftLine size={19} />
          Go Back
        </button>

        {/* Header */}
        <div className="text-center mb-6">
          {/* Logo */}
          <div className="flex items-center justify-center gap-1 mb-6">
            <RiRestaurant2Line className="text-[#F36B13]" size={27} />
            <span className="text-xl font-extrabold tracking-tight text-gray-900">
              Bite<span className="text-[#F36B13]">Reel</span>
            </span>
          </div>

          <p className="text-sm font-semibold text-[#B95A17] mb-2">
            Seller Portal
          </p>

          <h1 className="text-3xl font-bold text-gray-900">Login</h1>
        </div>

        {/* Login Form */}
        <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Email
              </label>

              <div className="flex items-center border border-gray-200 rounded-xl px-3 h-12 focus-within:border-[#F36B13] focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                <RiMailLine className="text-gray-500" size={19} />

                <input
                  type="email"
                  name="email"
                  placeholder="Enter Email"
                  value={sellerData.email}
                  onChange={handleChange}
                  className="w-full h-full px-3 outline-none text-sm text-gray-800 placeholder:text-gray-400 bg-transparent"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Password
              </label>

              <div className="flex items-center border border-gray-200 rounded-xl px-3 h-12 focus-within:border-[#F36B13] focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                <RiLockPasswordLine className="text-gray-500" size={19} />

                <input
                  type="password"
                  name="password"
                  placeholder="Enter Password"
                  value={sellerData.password}
                  onChange={handleChange}
                  className="w-full h-full px-3 outline-none text-sm text-gray-800 placeholder:text-gray-400 bg-transparent"
                  required
                />
              </div>
            </div>

            {/* Login Button */}
            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-gradient-to-r from-[#F36B13] to-[#FF791C] text-gray-950 font-semibold text-sm hover:brightness-105 active:scale-[0.98] transition-all shadow-sm"
            >
              Login
            </button>
          </form>

          {/* Register Link */}
          <p className="text-center text-sm text-gray-500 mt-5">
            Don't have an account?{" "}
            <Link
              to="/seller/register"
              className="font-semibold text-[#B95A17] hover:text-[#F36B13] transition-colors"
            >
              Register
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SellerLoginPage;
