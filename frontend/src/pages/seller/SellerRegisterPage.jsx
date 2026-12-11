import { Link, useNavigate } from "react-router";
import { useState } from "react";
import axios from "axios";
import {
  RiArrowLeftLine,
  RiPhoneLine,
  RiRestaurant2Line,
} from "@remixicon/react";
import MapLocationPicker from "../../components/MapLocationPicker.jsx";

const SellerRegisterPage = () => {
  const navigate = useNavigate();

  const [sellerData, setSellerData] = useState({
    name: "",
    email: "",
    password: "",
    mobilenumber: "",
    restaurantname: "",
    address: "",
    location: null,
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
        `${import.meta.env.VITE_API_BASE_URL}/auth/seller-register`,
        sellerData,
        { withCredentials: true },
      );

      setSellerData({
        name: "",
        email: "",
        password: "",
        mobilenumber: "",
        restaurantname: "",
        address: "",
        location: null,
      });

      navigate("/seller/profile")
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        alert("Seller already registered");
        return;
      }

      const message = axios.isAxiosError(error)
        ? error.response?.data?.message ||
          error.response?.data?.errors?.map((item) => item.message).join(", ")
        : undefined;
      alert(message || "Unable to register. Please try again.");
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF8EC] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-[400px]">
        {/* Go Back */}
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-sm text-gray-600 hover:text-[#F36B13] transition-colors mb-6"
        >
          <RiArrowLeftLine size={19} />
          Go Back
        </button>

        {/* Header */}
        <div className="text-center mb-4">
          {/* Logo */}
          <div className="flex items-center justify-center gap-1 mb-5">
            <RiRestaurant2Line size={26} className="text-[#F36B13]" />

            <span className="text-xl font-extrabold text-gray-900">
              Bite<span className="text-[#F36B13]">Reel</span>
            </span>
          </div>

          <p className="text-sm font-semibold text-[#B95A17] mb-2">
            Seller Portal
          </p>

          <h1 className="text-3xl font-bold text-gray-900">Register</h1>
        </div>

        {/* Register Form */}
        <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Owner Name */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Owner Name
              </label>

              <input
                name="name"
                type="text"
                placeholder="Enter Name"
                value={sellerData.name}
                onChange={handleChange}
                required
                className="w-full h-12 px-3 rounded-xl border border-gray-200 outline-none text-sm focus:border-[#F36B13] focus:ring-2 focus:ring-orange-100 transition-all"
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Email
              </label>

              <input
                name="email"
                type="email"
                placeholder="Enter Email"
                value={sellerData.email}
                onChange={handleChange}
                required
                className="w-full h-12 px-3 rounded-xl border border-gray-200 outline-none text-sm focus:border-[#F36B13] focus:ring-2 focus:ring-orange-100 transition-all"
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Password
              </label>

              <input
                name="password"
                type="password"
                placeholder="Enter Password"
                value={sellerData.password}
                onChange={handleChange}
                required
                className="w-full h-12 px-3 rounded-xl border border-gray-200 outline-none text-sm focus:border-[#F36B13] focus:ring-2 focus:ring-orange-100 transition-all"
              />
            </div>

            {/* Mobile Number */}
            <div>
              <label
                htmlFor="mobilenumber"
                className="block text-sm font-medium text-gray-800 mb-2"
              >
                Mobile Number
              </label>

              <div className="flex items-center gap-3 w-full h-12 px-3 rounded-xl border border-gray-200 focus-within:border-[#F36B13] focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                <RiPhoneLine
                  size={18}
                  aria-hidden="true"
                  className="shrink-0 text-gray-500"
                />
                <input
                  id="mobilenumber"
                  name="mobilenumber"
                  type="tel"
                  autoComplete="tel"
                  placeholder="Enter Mobile Number"
                  value={sellerData.mobilenumber}
                  onChange={handleChange}
                  required
                  className="w-full h-full outline-none text-sm bg-transparent"
                />
              </div>
            </div>

            {/* Restaurant Name */}
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Restaurant Name
              </label>

              <input
                name="restaurantname"
                type="text"
                placeholder="Restaurant Name"
                value={sellerData.restaurantname}
                onChange={handleChange}
                required
                className="w-full h-12 px-3 rounded-xl border border-gray-200 outline-none text-sm focus:border-[#F36B13] focus:ring-2 focus:ring-orange-100 transition-all"
              />
            </div>

            <MapLocationPicker
              label="Restaurant address"
              value={{
                address: sellerData.address,
                location: sellerData.location,
              }}
              onChange={({ address, location }) =>
                setSellerData((prev) => ({ ...prev, address, location }))
              }
            />

            {/* Register Button */}
            <button
              type="submit"
              disabled={!sellerData.location || !sellerData.address.trim()}
              className="w-full h-12 mt-2 rounded-xl bg-gradient-to-r from-[#F36B13] to-[#FF791C] text-gray-950 font-semibold text-sm hover:brightness-105 active:scale-[0.98] transition-all shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              Register
            </button>
          </form>

          {/* Login Link */}
          <p className="text-center text-sm text-gray-500 mt-5">
            Have an account?{" "}
            <Link
              to="/seller/login"
              className="font-semibold text-[#B95A17] hover:text-[#F36B13] transition-colors"
            >
              Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SellerRegisterPage;
