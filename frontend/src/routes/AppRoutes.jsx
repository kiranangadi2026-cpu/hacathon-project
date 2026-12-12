import {createBrowserRouter, Outlet, RouterProvider, useLocation} from "react-router"
import HomePage from '../pages/HomePage.jsx'
import PublicRoutes from './routes-gaurds/PublicRoutes.jsx'
import UserLoginPage from '../pages/user/UserLoginPage.jsx'
import UserRegisterPage from '../pages/user/UserRegisterPage.jsx'
import SellerLoginPage from '../pages/seller/SellerLoginPage.jsx'
import SellerRegisterPage from '../pages/seller/SellerRegisterPage.jsx'
import ProtectedRoutes from './routes-gaurds/ProtectedRoutes.jsx'
import UserProfilePage from '../pages/user/UserProfilePage.jsx'
import SellerProfile from '../pages/seller/SellerDashboardPage.jsx'
import SellerPublicRoutes from './routes-gaurds/SellerPublicRoutes.jsx'
import { getSellerData } from '../utils/userAuth.js'
import AddFood from "../pages/seller/AddFood.jsx"
import Reel from "../components/Reel.jsx"
import ReelsPage from "../pages/ReelsPage.jsx"
import SellerStorePage from "../pages/SellerStorePage.jsx"
import OrderSummaryPage from "../pages/OrderSummaryPage.jsx"
import OrdersPage from "../pages/OrdersPage.jsx"
import ConversationPage from "../pages/ConversationPage.jsx"
import SellerOrdersPage from "../pages/seller/SellerOrdersPage.jsx"
import NotificationBell from "../components/NotificationBell.jsx"
import AIChatPage from "../pages/AIChatPage.jsx"

const NotificationLayout = () => {
    const { pathname } = useLocation()
    const role = pathname.startsWith("/seller/") ? "seller" : "user"
    const isReelsPage =
        pathname.startsWith("/reels") || pathname.startsWith("/seller/reels")

    return (
        <>
            {!isReelsPage && (
                <NotificationBell
                    key={`${role}:${pathname === "/" ? "root" : "app"}`}
                    role={role}
                />
            )}
            <Outlet />
        </>
    )
}

const AppRoutes = () => {

    const router = createBrowserRouter([
        {
            element: <NotificationLayout />,
            children: [
        {
            path:"/",
            element:<PublicRoutes/>,
            children:[
                {
                    path:"",
                    element:<HomePage/>
                },
                {
                    path:"user/login",
                    element:<UserLoginPage/>
                },
                {
                    path:"user/register",
                    element:<UserRegisterPage/>
                },
                {
                    path:"seller",
                    element:<SellerPublicRoutes/>,
                    children:[
                        {
                            path:"login",
                            element:<SellerLoginPage/>
                        },
                        {
                            path:"register",
                            element:<SellerRegisterPage/>
                        }
                    ]
                }
            ]
        },
        {
            path:"/reels",
            element:<ReelsPage/>
        },
        {
            path:"/reels/:foodId",
            element:<ReelsPage/>
        },
        {
            path:"/store/:sellerId",
            element:<SellerStorePage/>
        },
        {
            path:"/",
            element:<ProtectedRoutes/>,
            children:[
                {
                    path:"user/profile",
                    element:<UserProfilePage/>
                },
                {
                    path:"order/:foodId",
                    element:<OrderSummaryPage/>
                },
                {
                    path:"orders",
                    element:<OrdersPage/>
                },
                {
                    path:"ai",
                    element:<AIChatPage/>
                },
                {
                    path:"chat/:conversationId",
                    element:<ConversationPage/>
                }
            ]
        },
        {
            path:"/",
            element:<ProtectedRoutes
                checkAuthentication={getSellerData}
                loginPath="/seller/login"
            />,
            children:[
                {
                    path:"seller/profile",
                    element:<SellerProfile/>
                },
                {
                    path:"seller/reels",
                    element:<ReelsPage sellerView/>
                },
                {
                    path:"seller/orders",
                    element:<SellerOrdersPage/>
                },
                {
                    path:"seller/ai",
                    element:<AIChatPage/>
                },
                {
                    path:"seller/chat/:conversationId",
                    element:<ConversationPage sellerView/>
                },
                {
                    path:"seller/add-food",
                    element:<AddFood/>
                },
                {
                    path:"seller/reel/:foodId",
                    element:<Reel sellerView/>
                }
            ]
        }
            ]
        }
    ])
  return <RouterProvider router={router} />
}

export default AppRoutes