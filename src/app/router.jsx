import { createBrowserRouter } from "react-router";
import { PageLoading } from "../components/layout/PageLoading.jsx";
import { RootLayout } from "../layouts/RootLayout.jsx";
import NotFoundPage from "../pages/NotFoundPage.jsx";
import RouteErrorPage from "../pages/RouteErrorPage.jsx";

// Each page is its own chunk, loaded when first visited (route-level code splitting).
const page = (load) => () => load().then((module) => ({ Component: module.default }));

export const routes = [
  {
    path: "/",
    Component: RootLayout,
    HydrateFallback: PageLoading,
    // Errors inside a page render here, inside the layout, so the header stays usable.
    children: [
      {
        ErrorBoundary: RouteErrorPage,
        children: [
          { index: true, lazy: page(() => import("../pages/HomePage.jsx")) },
          { path: "opportunities", lazy: page(() => import("../pages/OpportunitiesPage.jsx")) },
          { path: "opportunities/:id", lazy: page(() => import("../pages/OpportunityDetailPage.jsx")) },
          { path: "assistant", lazy: page(() => import("../pages/AssistantPage.jsx")) },
          { path: "saved", lazy: page(() => import("../pages/SavedPage.jsx")) },
          { path: "profile", lazy: page(() => import("../pages/ProfilePage.jsx")) },
          { path: "how-it-works", lazy: page(() => import("../pages/HowItWorksPage.jsx")) },
          { path: "about", lazy: page(() => import("../pages/AboutPage.jsx")) },
          { path: "privacy", lazy: page(() => import("../pages/PrivacyPage.jsx")) },
          { path: "terms", lazy: page(() => import("../pages/TermsPage.jsx")) },
          { path: "design-system", lazy: page(() => import("../pages/DesignSystemPage.jsx")) },
          // Eager: the error page also renders it, and it must work even when chunks cannot load.
          { path: "*", Component: NotFoundPage, handle: { notFound: true } },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
