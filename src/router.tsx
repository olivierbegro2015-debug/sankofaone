import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
  });

  let firstRender = true;
  const router = createRouter({
    routeTree,
    context: { queryClient },
    // The first render after the page arrives never moves the page: the inline restore script already placed it
    // before the visitor could scroll, and jumping back to the top here fought visitors who scroll while it loads.
    scrollRestoration: () => {
      if (firstRender) { firstRender = false; return false; }
      return true;
    },
    // Load the next page's code and data as soon as a link is hovered or touched, for near-instant transitions.
    defaultPreload: "intent",
    defaultPreloadDelay: 30,
    defaultPreloadStaleTime: 0,
    defaultViewTransition: true,
    defaultPendingMs: 400,
  });

  return router;
};
