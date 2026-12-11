import { useEffect, useState } from "react";
import axios from "axios";
import { Navigate, Outlet, useLocation } from "react-router";
import { getUserData } from "../../utils/userAuth";

const ProtectedRoutes = ({
  checkAuthentication = getUserData,
  loginPath = "/user/login",
}) => {
  const location = useLocation();
  const [status, setStatus] = useState("checking");
  const [sessionData, setSessionData] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let isCurrent = true;

    const verifySession = async () => {
      try {
        const session = await checkAuthentication();

        if (isCurrent) {
          setSessionData(session || null);
          setStatus(session ? "authenticated" : "unauthenticated");
        }
      } catch (error) {
        if (!isCurrent) {
          return;
        }

        if (axios.isAxiosError(error) && error.response?.status === 401) {
          setStatus("unauthenticated");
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

    verifySession();

    return () => {
      isCurrent = false;
    };
  }, [checkAuthentication, retryCount]);

  if (status === "checking") {
    return <p role="status">Checking your login...</p>;
  }

  if (status === "unauthenticated") {
    return (
      <Navigate
        to={loginPath}
        replace
        state={{ from: location }}
      />
    );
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

  return <Outlet context={sessionData} />;
};

export default ProtectedRoutes;
