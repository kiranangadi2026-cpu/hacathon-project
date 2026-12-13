# Frontend reference

BiteReel's frontend is a mobile-first React application built with Vite. It provides public food reels and restaurant pages, user ordering and profiles, seller menu/order management, realtime chat and notifications, and role-specific AI chat.

For the API's complete endpoint, schema, payment, and token reference, see [the backend README](../backend/README.md).

## Contents

- [Requirements and setup](#requirements-and-setup)
- [How the frontend talks to the backend](#how-the-frontend-talks-to-the-backend)
- [Authentication and route access](#authentication-and-route-access)
- [Pages and user journeys](#pages-and-user-journeys)
- [API integration reference](#api-integration-reference)
- [Realtime behavior](#realtime-behavior)
- [Maps and external services](#maps-and-external-services)
- [Frontend source map](#frontend-source-map)
- [Operational notes and limitations](#operational-notes-and-limitations)

## Requirements and setup

The app uses React 19, React Router, Axios, Socket.IO Client, Leaflet/React Leaflet, Tailwind CSS 4, and Vite.

1. Install a supported Node.js version.
2. From the repository root, install frontend dependencies and configure the API URL:

   ```powershell
   Set-Location .\frontend
   npm install
   Copy-Item .env.example .env.local
   ```

3. Ensure `frontend/.env.local` contains the API base URL, including `/api`:

   ```dotenv
   VITE_API_BASE_URL=http://localhost:3000/api
   ```

   Set this to the deployed backend URL for another environment. Vite exposes `VITE_` variables in browser code, so never put backend secrets, Groq keys, or Razorpay secrets in this file.

4. Start the development server:

   ```powershell
   npm run dev
   ```

   Vite prints the local URL (normally `http://localhost:5173`). The backend must be running and configured to allow that origin.

Other available commands:

```powershell
npm run build
npm run lint
npm run preview
```

`build` creates the production bundle in `frontend/dist`; `preview` serves that built bundle locally. There is no frontend test script configured.

## How the frontend talks to the backend

The API base is read from `import.meta.env.VITE_API_BASE_URL`. Page components append paths such as `/auth/user-get`, `/food/get-allFood`, and `/orders`. With the example value, the resulting URL is `http://localhost:3000/api/auth/user-get`.

Most reads and writes use Axios with JSON request/response bodies. Protected API requests attach an access token as:

```http
Authorization: Bearer <access-token>
```

The frontend does not persist access tokens in local storage. `src/utils/userAuth.js` obtains one from the appropriate refresh-cookie endpoint when a page or component needs it. The refresh request uses `withCredentials: true`; protected API requests then use the returned bearer token. For the backend's exact access/refresh lifetimes, cookie details, and security considerations, refer to [the backend token documentation](../backend/README.md#authentication-and-tokens).

Most API failures are displayed from the backend's `message` field. Auth and food validation failures can instead return an `errors` array; registration and food-upload forms surface those field messages. Pages typically show a loading state, a retry/error state, and an empty state where appropriate.

### Example request shapes

Get the current user profile:

```js
const accessToken = await getUserAccessToken();
const response = await axios.get(
  `${import.meta.env.VITE_API_BASE_URL}/auth/user-get`,
  { headers: { Authorization: `Bearer ${accessToken}` } },
);
const user = response.data.user;
```

Registering and login send JSON and include credentials so the browser can accept the HttpOnly refresh cookie. Food creation sends multipart data:

```js
const formData = new FormData();
formData.append("name", "Masala Dosa");
formData.append("description", "Crispy dosa with potato masala");
formData.append("price", "120");
formData.append("video", videoFile);

await axios.post(
  `${import.meta.env.VITE_API_BASE_URL}/food/create-food`,
  formData,
  { headers: { Authorization: `Bearer ${sellerAccessToken}` } },
);
```

Axios sets the multipart boundary automatically; do not manually set a bare `Content-Type: multipart/form-data` header.

Money fields use the backend's units: food prices are rupee values, while order API amounts are integer paise. The frontend formats order amounts by dividing by 100. The seller dashboard's totals are gross order amounts, not profit or payout.

## Authentication and route access

Users and sellers are separate roles with separate login, registration, refresh, and logout endpoints. `userAuth.js` provides role-specific helpers:

- `getUserAccessToken()` and `getSellerAccessToken()` call the respective refresh endpoint and return an access token.
- Simultaneous refresh requests for the same role share an in-flight promise to avoid duplicate refresh calls.
- `getUserData()` and `getSellerData()` refresh and then fetch the role's profile.
- `getCommentAccessToken()` tries a user session and falls back to a seller session when the user is not authenticated, allowing either role to comment.

`ProtectedRoutes` checks the current account before rendering private pages, shows a loading or retryable error state while checking, and redirects anonymous visitors to login. It preserves the attempted user destination so login can return to it. Seller routes use the same guard with seller-specific authentication and `/seller/login`.

`PublicRoutes` and `SellerPublicRoutes` check existing sessions around the respective login/register pages. Login and registration responses set refresh cookies; the frontend relies on those cookies for subsequent access-token refreshes.

## Pages and user journeys

### Route map

| Route | Access | Screen |
|---|---|---|
| `/` | Public | Welcome page with user/seller registration entry points |
| `/user/login`, `/user/register` | Public/user-aware | User sign-in and account creation |
| `/seller/login`, `/seller/register` | Public/seller-aware | Seller sign-in and restaurant account creation |
| `/reels`, `/reels/:foodId` | Public | Food reel feed; optional food ID scrolls to a reel |
| `/store/:sellerId` | Public | Restaurant details and its food reels |
| `/user/profile` | User | Profile, saved reels, and confirmed order count |
| `/order/:foodId` | User | Food order summary, checkout, or start a restaurant conversation |
| `/orders` | User | Ongoing, cancelled, and delivered orders |
| `/chat/:conversationId` | User conversation member | User/restaurant conversation and quoted checkout |
| `/ai` | User | Food discovery AI chat and recommendations |
| `/seller/profile` | Seller | Seller dashboard |
| `/seller/reels` | Seller | Reel feed in seller mode |
| `/seller/reel/:foodId` | Seller | Open one of the seller's own reels |
| `/seller/add-food` | Seller | Upload a food reel and create a menu item |
| `/seller/orders` | Seller | Restaurant inbox with messages and orders |
| `/seller/chat/:conversationId` | Seller conversation member | Reply to a customer and provide a quote |
| `/seller/ai` | Seller | Sales and menu insights AI chat |

### User experience

- **Reels:** vertically snap-scrolling food videos, mute/play controls, like/save, comments, restaurant store links, and a place-order action. Seller-mode reels show a user-account message instead of opening checkout.
- **Restaurant store:** public restaurant name, address, phone/email links, and a grid of its food reels. Selecting a reel opens it in the main feed.
- **Ordering:** the food summary page loads the public food record. Checkout requests a backend Razorpay order, loads Razorpay Checkout in the browser, and posts the Razorpay callback to the backend for verification. The page also offers a message-the-restaurant flow.
- **Orders:** displays ongoing/cancelled/delivered tabs, amount, order status, delivery address, and delivery countdown when available. Users can request cancellation while eligible; live order events trigger a refresh.
- **Profile:** displays saved and liked reel counts and the backend-derived confirmed-order count. The edit form updates name, phone number, address, and map location; saved reels link back to the feed.
- **Comments:** a dialog loads public comments and allows either signed-in role to add one. Comments are fetched over REST rather than streamed live.

### Seller experience

- **Dashboard:** loads seller profile, menu, orders, and conversations together. It shows order status counts, gross sales, date-range sales bars, best sellers, recent orders, customer messages, and menu engagement counts.
- **Dashboard tools:** filter/search orders, export currently matching orders as CSV, accept placed orders, open associated chats, edit restaurant profile/location, and edit/remove menu items.
- **Add food:** validates a selected video file in the browser, previews it, and submits the video and menu fields as multipart form data. The backend uploads the video to ImageKit.
- **Restaurant inbox:** switch between customer conversations and orders, reply to customers, send rupee-denominated additional-price quotes, and accept eligible orders.
- **AI sales assistant:** chat about seller gross sales, sold dishes, engagement, and potential improvements. The side panel shows sales and top-dish snapshots based on the latest returned insights.

The dashboard's charts, top foods, status counters, and CSV are computed in the browser from the seller's order/menu responses. Gross sales exclude pending, cancelling, and cancelled orders. Sales are not profit; the backend does not track costs or payouts.

### Shared navigation and notifications

`Navbar` provides a fixed bottom bar for Reels, AI, Orders, and Profile, with user/seller destinations chosen from the current route. `NotificationLayout` selects a notification account role from the URL and hides the notification bell on `/reels` and `/seller/reels` so it does not cover the video experience.

`NotificationBell` loads persisted notifications, subscribes to Socket.IO for new/read updates, displays an unread count and a five-second toast, and navigates to the relevant order or conversation when a notification is opened.

## API integration reference

This table summarizes the backend resources called by the frontend. The backend README documents all request validators, response bodies, statuses, and error cases.

| Frontend feature | Backend resource(s) | Data/use |
|---|---|---|
| User sign-up/sign-in | `POST /auth/user-register`, `POST /auth/user-login` | User profile fields and credentials; browser receives refresh cookie |
| Seller sign-up/sign-in | `POST /auth/seller-register`, `POST /auth/seller-login` | Seller profile, restaurant name, location, and credentials |
| Session and profiles | `POST /auth/user-refresh`, `POST /auth/seller-refresh`, `GET /auth/user-get`, `GET /auth/seller-get`, `PATCH /auth/user-profile`, `PATCH /auth/seller-profile`, logout endpoints | Get fresh bearer token, profile data, update form fields, and end refresh session |
| Public reels and stores | `GET /food/get-allFood`, `GET /food/by-id/:foodId`, `GET /food/by-seller/:sellerId`, `GET /auth/seller-public/:sellerId` | Food documents, restaurant profile, video URL, rupee price |
| Reactions and comments | `PUT /food/:foodId/like`, `PUT /food/:foodId/save`, `GET/POST /food/:foodId/comments` | Like/save `{ "active": true|false }`; comment `{ "text": "..." }` |
| Seller menu | `POST /food/create-food`, `GET /food/my-food`, `PUT /food/my-food/:foodId`, `DELETE /food/delete-food/:foodId` | Multipart video creation; list includes engagement counts; edit/remove seller-owned items |
| Orders | `POST /orders`, `POST /orders/:orderId/verify-payment`, `GET /orders`, `POST /orders/:orderId/cancel` | Checkout setup, Razorpay callback verification, order list, cancellation/refund |
| Seller orders | `GET /orders/seller`, `POST /orders/seller/:orderId/accept` | Seller inbox, customer display name, order acceptance |
| Conversations | `POST /conversations`, `GET /conversations/mine`, `GET /conversations/:id`, `POST /conversations/:id/messages`, `POST /conversations/:id/quote`, `POST /orders/from-conversation` | Food-specific chat, text messages, quotes in rupees, quoted checkout |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` | Initial list/unread count and read-state updates |
| AI | `POST /ai/chat` | `{ "messages": [{ "role": "user", "content": "..." }] }`; response includes `answer` and role-specific `insights` |

Example AI request constructed by the chat page:

```json
{
  "messages": [
    { "role": "user", "content": "Which food sold best this week?" }
  ]
}
```

The page sends the last 12 user/assistant messages and uses the returned `answer` for the transcript. The returned `insights` populate the seller sales/menu cards or the user's nearby-restaurant/popular-food cards. Selecting a restaurant recommendation opens `/store/:sellerId`.

## Realtime behavior

`src/utils/realtime.js` creates a Socket.IO client connected to the backend origin derived from `VITE_API_BASE_URL`, with `{ auth: { token: accessToken } }`.

Frontend subscriptions:

| Screen | Events used | Client behavior |
|---|---|---|
| Notification bell | `notification:new`, `notification:read`, `notification:read-all` | Merge live notices into the list, update unread count, show toast |
| Conversation page | `chat:message`, `conversation:updated`, `order:updated` | Join the authorized conversation room, append new messages, update quote/order state |
| User orders | `order:updated` | Re-fetch the user's order list |
| Seller dashboard and inbox | `order:updated`, `conversation:updated` | Re-fetch dashboard or inbox data |

REST responses remain the source of the initial page state. Realtime events are not persisted by the browser; after reconnects or missed events, screens refresh the relevant REST data. A failed socket connection is surfaced as a message where the screen supports it.

## Maps and external services

`MapLocationPicker` uses Leaflet and OpenStreetMap tiles. Users and sellers can click/drag a pin or use browser geolocation; reverse geocoding through the public Nominatim endpoint fills an editable address. The selected location is sent to the backend as `{ "lat": number, "lng": number }` with the address string.

Keep visible OpenStreetMap attribution and respect public tile/geocoding usage policies. The picker serializes reverse-geocoding requests to at most one per second, but this is not a production-scale geocoding service. Public Nominatim and tile services have usage limits and no uptime guarantee. Browser geolocation requires user permission and a secure context (HTTPS or localhost).

Razorpay's checkout JavaScript is loaded on demand from `https://checkout.razorpay.com/v1/checkout.js`. The frontend receives only the public key ID and payment order parameters from the backend; the secret key remains on the backend. Groq is also called only by the backend, never directly from the browser.

## Frontend source map

```text
frontend/
  .env.example               Vite API URL example
  index.html                 Browser entry HTML, title, icon, Remix Icon stylesheet
  package.json               Scripts and runtime/development dependencies
  vite.config.js             React and Tailwind Vite plugins
  eslint.config.js           ESLint rules for JS/JSX and React hooks
  src/
    main.jsx                 React DOM entry point
    App.jsx                  Root application component
    index.css                Tailwind CSS import
    App.css                  Additional app stylesheet (currently empty)
    routes/
      AppRoutes.jsx          Browser routes and notification layout
      routes-gaurds/         Public, user/seller public, and protected route guards
    utils/
      userAuth.js            Refresh-token requests, profile lookup, role token helpers
      realtime.js            Authenticated Socket.IO client factory
    components/
      Navbar.jsx             Fixed bottom role-aware navigation
      NotificationBell.jsx   Persistent/live notification list, unread state, toast
      MapLocationPicker.jsx  Map pin, geolocation, reverse geocoding
      Reel.jsx               Single video/reaction/comment/order card
      ReelCard.jsx           Food reel thumbnail/link
      CommentsModal.jsx      Comment list and submission dialog
    pages/
      HomePage.jsx, ReelsPage.jsx, SellerStorePage.jsx
      OrderSummaryPage.jsx, OrdersPage.jsx, ConversationPage.jsx, AIChatPage.jsx
      user/                  User login, registration, and profile pages
      seller/                Seller login, registration, dashboard, menu upload,
                             seller orders/inbox, and legacy profile page
```

The active `/seller/profile` route renders `SellerDashboardPage.jsx`; `SellerProfilePage.jsx` remains in the source tree but is not mounted by the current route configuration.

Styling is primarily utility classes via Tailwind CSS 4 and its Vite plugin. Layouts are designed for narrow/mobile screens first and expand at larger breakpoints. Remix Icon React components are used in many screens; `index.html` also loads the Remix Icon font stylesheet.

## Operational notes and limitations

- The frontend expects the backend API URL to end in `/api`; endpoint paths appended by components do not add that prefix themselves.
- The browser must be able to reach the backend, and backend CORS must allow the frontend origin and credentials for refresh-cookie requests.
- Access tokens are held in page/component state and acquired through refresh helpers; there is no centralized Axios interceptor or persistent access-token cache.
- Public Nominatim and OpenStreetMap tile servers are suitable only for light development/demo use unless their usage policies and capacity fit the deployment.
- Some visual assets and icons are remote/CDN resources; ensure production network policy permits them.
- `npm run lint` and `npm run build` are available. No automated frontend test script is defined in `package.json`.
