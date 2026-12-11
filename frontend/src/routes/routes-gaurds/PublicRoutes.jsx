import { useEffect, useState } from "react";
import axios from "axios";
import { Navigate, Outlet, useLocation } from "react-router";
import { isUserAuthenticated } from "../../utils/userAuth";

const PublicRoutes = () => {
  const { pathname } = useLocation();
  const [status, setStatus] = useState("checking");
  const [errorMessage, setErrorMessage] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let isCurrent = true;

    const checkSession = async () => {
      try {
        const isAuthenticated = await isUserAuthenticated();

        if (isCurrent) {
          setStatus(isAuthenticated ? "authenticated" : "anonymous");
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
              : "Unable to verify your login session.",
        );
        setStatus("error");
      }
    };

    checkSession();

    return () => {
      isCurrent = false;
    };
  }, [retryCount]);

  if (status === "checking") {
    return <p role="status">Checking your login...</p>;
  }

  if (
    status === "authenticated" &&
    pathname !== "/user/register" &&
    !pathname.startsWith("/seller/")
  ) {
    return <Navigate to="/user/profile" replace />;
  }

  if (status === "error") {
    return (
      <main className="p-6 text-center">
        <p role="alert">{errorMessage}</p>
        <button
          type="button"
          onClick={() => {
            setStatus("checking");
            setErrorMessage("");
            setRetryCount((count) => count + 1);
          }}
          className="mt-4 rounded bg-orange-500 px-4 py-2 text-white"
        >
          Try again
        </button>
      </main>
    );
  }

  return <Outlet />;
};

export default PublicRoutes;