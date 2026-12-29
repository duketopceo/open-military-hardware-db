import { Switch, Route, Router } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import OverviewPage from "@/pages/overview";
import ExplorerPage from "@/pages/explorer";
import TimelinePage from "@/pages/timeline";
import CoveragePage from "@/pages/coverage";
import PlatformDetailPage from "@/pages/platform-detail";
import StatsPage from "@/pages/stats";
import ComparePage from "@/pages/compare";
import NotFound from "@/pages/not-found";

function AppRouter() {
  return (
    <Switch>
      <Route path="/" component={OverviewPage} />
      <Route path="/explorer" component={ExplorerPage} />
      <Route path="/timeline" component={TimelinePage} />
      <Route path="/coverage" component={CoveragePage} />
      <Route path="/platform/:id" component={PlatformDetailPage} />
      <Route path="/stats" component={StatsPage} />
      <Route path="/compare" component={ComparePage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router hook={useHashLocation}>
          <AppRouter />
        </Router>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
