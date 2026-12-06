import { StrictMode, Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { PostHogProvider } from "@posthog/react";
import { posthog } from "@/lib/analytics";
import { ThemeProvider } from "@/lib/theme";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Failure } from "@/components/common";
import { queryClient } from "@/lib/api";
import App from "./App";
import "./index.css";
import "./linktree.css";
class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main className="public-page">
        <Failure
          error={
            new Error(
              "A página não pôde ser exibida. Recarregue para tentar novamente.",
            )
          }
        />
        <Button onClick={() => location.reload()}>Recarregar portal</Button>
      </main>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <TooltipProvider>
            <PostHogProvider client={posthog}>
              <BrowserRouter>
                <App />
              </BrowserRouter>
            </PostHogProvider>
            <Toaster richColors position="top-right" />
          </TooltipProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
