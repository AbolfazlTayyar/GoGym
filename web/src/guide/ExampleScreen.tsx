import { QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { TabLayout } from "../components/TabLayout";
import { NewAthletePage } from "../pages/AthleteFormPage";
import { BuilderPage } from "../pages/builder/BuilderPage";
import { DayViewPage } from "../pages/DayViewPage";
import { HomePage } from "../pages/HomePage";
import { MovementsPage } from "../pages/MovementsPage";
import { exampleClient } from "./example";
import type { Step } from "./steps";

const routes = [
  {
    element: <TabLayout />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/movements", element: <MovementsPage /> },
    ],
  },
  { path: "/athletes/new", element: <NewAthletePage /> },
  { path: "/plans/:planId", element: <DayViewPage /> },
  { path: "/plans/:planId/edit", element: <BuilderPage /> },
];

// The app's own screen for a step, with its own address and cache, so the coach's are untouched.
export function ExampleScreen({ step }: { step: Step }) {
  const [client] = useState(() => exampleClient(step.scene));
  const [router] = useState(() => {
    const [pathname, search] = step.path.split("?");
    return createMemoryRouter(routes, {
      initialEntries: [{ pathname, search: search && `?${search}`, state: step.state }],
    });
  });
  return (
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
