import axios from "axios";

let userAccessTokenRequest;
let sellerAccessTokenRequest;

async function getAuthenticatedData(role) {
  const endpoint = role === "user" ? "user" : "seller";

  try {
    const accessToken =
      role === "user"
        ? await getUserAccessToken()
        : await getSellerAccessToken();
    const profileResponse = await axios.get(
      `${import.meta.env.VITE_API_BASE_URL}/auth/${endpoint}-get`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        withCredentials: true,
      },
    );

    return profileResponse.data[endpoint] ?? null;
  } catch (error) {
    if (
      axios.isAxiosError(error) &&
      [401, 403].includes(error.response?.status)
    ) {
      return null;
    }

    throw error;
  }
}

export function isUserAuthenticated() {
  return getAuthenticatedData("user").then(Boolean);
}

export function getUserData() {
  return getAuthenticatedData("user");
}

export function isSellerAuthenticated() {
  return getAuthenticatedData("seller").then(Boolean);
}

export function getSellerData() {
  return getAuthenticatedData("seller");
}

export async function getSellerAccessToken() {
  if (!sellerAccessTokenRequest) {
    sellerAccessTokenRequest = axios
      .post(
        `${import.meta.env.VITE_API_BASE_URL}/auth/seller-refresh`,
        {},
        { withCredentials: true },
      )
      .then((response) => {
        const accessToken = response.data.accessToken;
        if (!accessToken) {
          throw new Error(
            "Seller refresh endpoint did not return an access token.",
          );
        }
        return accessToken;
      })
      .finally(() => {
        sellerAccessTokenRequest = null;
      });
  }

  return sellerAccessTokenRequest;
}

export async function getUserAccessToken() {
  if (!userAccessTokenRequest) {
    userAccessTokenRequest = axios
      .post(
        `${import.meta.env.VITE_API_BASE_URL}/auth/user-refresh`,
        {},
        { withCredentials: true },
      )
      .then((response) => {
        const accessToken = response.data.accessToken;
        if (!accessToken) {
          throw new Error(
            "User refresh endpoint did not return an access token.",
          );
        }
        return accessToken;
      })
      .finally(() => {
        userAccessTokenRequest = null;
      });
  }

  return userAccessTokenRequest;
}

export async function getCommentAccessToken() {
  try {
    return await getUserAccessToken();
  } catch (error) {
    if (
      !axios.isAxiosError(error) ||
      ![401, 403].includes(error.response?.status)
    ) {
      throw error;
    }

    return getSellerAccessToken();
  }
}
