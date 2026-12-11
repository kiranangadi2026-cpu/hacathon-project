
import axios from "axios";
import { useState } from "react";
import { useNavigate } from "react-router";
import { getSellerAccessToken } from "../../utils/userAuth";

const AddFood = () => {
  const navigate = useNavigate();

  const [foodName, setFoodName] = useState("");
  const [description, setDescription] = useState("");
  const [foodPrice, setFoodPrice] = useState("");
  const [video, setVideo] = useState(null);
  const [preview, setPreview] = useState(null);

  const handleVideoChange = (e) => {
    const file = e.target.files[0];

    if (file) {
      if (!file.type.startsWith("video/")) {
        alert("Please select a valid video file");
        return;
      }

      setVideo(file);
      setPreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!video) {
      alert("Please upload a food reel");
      return;
    }

    const formData = new FormData();

    formData.append("video", video);
    formData.append("name", foodName);
    formData.append("description", description);
    formData.append("price", foodPrice);

    try {
      const accessToken = await getSellerAccessToken();
      const response = await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/food/create-food`,
        formData,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      navigate("/seller/profile");
    } catch (error) {
      const validationErrors = axios.isAxiosError(error)
        ? error.response?.data?.errors
        : undefined;
      const message = Array.isArray(validationErrors)
        ? validationErrors.map((item) => item.message).join(", ")
        : axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : error instanceof Error
            ? error.message
            : "Unable to add food. Please try again.";

      alert(message);
    }
  };

  return (
    <div className="min-h-screen bg-[#fffaf0] px-4 pt-4 pb-10">

      {/* Header */}
      <div className="flex items-center gap-3 mb-5">

        <button
          onClick={() => navigate(-1)}
          className="w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-sm"
        >
          <i className="ri-arrow-left-line text-lg"></i>
        </button>

        <h2 className="text-sm font-bold text-gray-900">
          Add Food Item
        </h2>

      </div>

      {/* Food Form */}
      <form onSubmit={handleSubmit}>

        {/* Video Upload */}
        <label className="block bg-white border border-dashed border-[#d8cbb9] rounded-2xl h-40 flex flex-col items-center justify-center cursor-pointer hover:border-orange-400 transition overflow-hidden">

          {preview ? (
            <video
              src={preview}
              controls
              className="w-full h-full object-cover"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <>
              <div className="w-10 h-10 rounded-full bg-[#fff0e5] flex items-center justify-center mb-2">
                <i className="ri-upload-cloud-2-line text-xl text-[#d97736]"></i>
              </div>

              <p className="text-xs font-medium text-gray-800">
                Drag and drop or select from folder
              </p>

              <p className="text-[9px] text-gray-400 mt-1">
                Upload a short vertical food reel (MP4 or MOV)
              </p>
            </>
          )}

          <input
            type="file"
            accept="video/mp4,video/quicktime,video/*"
            className="hidden"
            onChange={handleVideoChange}
          />

        </label>

        {/* Input Fields */}
        <div className="bg-white rounded-2xl p-3 mt-3 shadow-sm border border-[#f3eadc] space-y-3">

          {/* Food Name */}
          <div>
            <label className="text-[10px] font-semibold text-gray-800">
              Food Name
            </label>

            <input
              type="text"
              placeholder="Food Name"
              value={foodName}
              onChange={(e) => setFoodName(e.target.value)}
              className="w-full mt-1 px-3 py-2.5 text-xs border border-gray-200 rounded-xl outline-none focus:border-orange-400"
              required
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-[10px] font-semibold text-gray-800">
              Description
            </label>

            <textarea
              placeholder="Describe your food item..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full mt-1 px-3 py-2.5 text-xs border border-gray-200 rounded-xl outline-none resize-none focus:border-orange-400"
              required
            />
          </div>

          {/* Food Price */}
          <div>
            <label className="text-[10px] font-semibold text-gray-800">
              Food Price
            </label>

            <input
              type="number"
              placeholder="Food Price (₹)"
              min="1"
              value={foodPrice}
              onChange={(e) => setFoodPrice(e.target.value)}
              className="w-full mt-1 px-3 py-2.5 text-xs border border-gray-200 rounded-xl outline-none focus:border-orange-400"
              required
            />
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            className="w-full bg-[#f97316] hover:bg-[#ea580c] active:scale-[0.98] transition-all text-white rounded-xl py-3 text-xs font-semibold"
          >
            Add Item
          </button>

        </div>

      </form>

    </div>
  );
};

export default AddFood;
