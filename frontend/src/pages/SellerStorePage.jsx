import axios from "axios";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import ReelCard from "../components/ReelCard";

const SellerStorePage = () => {
  const { sellerId } = useParams();
  const navigate = useNavigate();
  const [seller, setSeller] = useState(null);
  const [foods, setFoods] = useState([]);
  const [status, setStatus] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isCurrent = true;

    const fetchStore = async () => {
      try {
        const [sellerResponse, foodsResponse] = await Promise.all([
          axios.get(
            `${import.meta.env.VITE_API_BASE_URL}/auth/seller-public/${sellerId}`,
          ),
          axios.get(
            `${import.meta.env.VITE_API_BASE_URL}/food/by-seller/${sellerId}`,
          ),
        ]);
        const sellerData = sellerResponse.data.seller;
        const sellerFoods = foodsResponse.data.foods;

        if (!sellerData || !Array.isArray(sellerFoods)) {
          throw new Error("The server returned invalid store data.");
        }

        if (isCurrent) {
          setSeller(sellerData);
          setFoods(sellerFoods);
          setStatus("loaded");
        }
      } catch (error) {
        if (!isCurrent) {
          return;
        }

        setErrorMessage(
          axios.isAxiosError(error)
            ? error.response?.data?.message || error.message
            : error instanceof Error
              ? error.message
              : "Unable to load this store.",
        );
        setStatus("error");
      }
    };

    fetchStore();

    return () => {
      isCurrent = false;
    };
  }, [sellerId]);

  if (status === "loading") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#fffaf0]" role="status">
        Loading store...
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#fffaf0] p-6 text-center">
        <p role="alert">{errorMessage}</p>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="bg-[#f97316] px-4 py-2 text-sm font-semibold text-white"
        >
          Go back
        </button>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-[#fffaf0] px-4 pb-8 pt-4">
      <header className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="flex h-10 w-10 items-center justify-center bg-white shadow-sm"
        >
          <i className="ri-arrow-left-line" aria-hidden="true"></i>
        </button>
        <h1 className="text-lg font-bold text-gray-900">Store</h1>
      </header>

      <section className="border border-[#f3eadc] bg-white p-4 shadow-sm">
        <h2 className="text-xl font-bold text-gray-900">
          {seller.restaurantname || seller.name}
        </h2>
        <div className="mt-2 space-y-2 text-sm text-gray-500">
          <p className="flex items-start gap-2">
            <i className="ri-map-pin-line mt-0.5" aria-hidden="true"></i>
            <span>{seller.address}</span>
          </p>
          {seller.mobilenumber && (
            <p className="flex items-center gap-2">
              <i className="ri-phone-line" aria-hidden="true"></i>
              <a href={`tel:${seller.mobilenumber}`}>{seller.mobilenumber}</a>
            </p>
          )}
          {seller.email && (
            <p className="flex items-center gap-2">
              <i className="ri-mail-line" aria-hidden="true"></i>
              <a href={`mailto:${seller.email}`}>{seller.email}</a>
            </p>
          )}
        </div>
      </section>

      <section className="mt-6" aria-label="Store food reels">
        <h2 className="mb-3 text-base font-semibold text-gray-900">
          Food Reels
        </h2>
        {foods.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-500">
            This store has no food reels yet.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-0">
            {foods.map((food) => (
              <ReelCard
                key={food._id}
                food={food}
                className="w-full"
                to={`/reels/${food._id}`}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
};

export default SellerStorePage;
