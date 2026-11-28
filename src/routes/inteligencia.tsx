import { createFileRoute } from "@tanstack/react-router";

import { IntelligenceModule } from "@/components/intelligence";
import { pageHead } from "@/components/shared";

export const Route = createFileRoute("/inteligencia")({
  head: () =>
    pageHead(
      "Konnexy Intelligence",
      "Inteligência estratégica baseada em evidências verificáveis.",
    ),
  component: IntelligenceModule,
});
