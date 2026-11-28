import { createFileRoute } from "@tanstack/react-router";

import { CompetitorsModule } from "@/components/competitors";
import { pageHead } from "@/components/shared";

export const Route = createFileRoute("/concorrentes")({
  head: () =>
    pageHead("Concorrentes", "Comparações de presença digital com informações verificáveis."),
  component: CompetitorsModule,
});
