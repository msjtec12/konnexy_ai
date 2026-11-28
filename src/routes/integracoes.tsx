import { createFileRoute } from '@tanstack/react-router';
import { Integrations } from '@/components/settings';
import { pageHead } from '@/components/shared';
export const Route = createFileRoute('/integracoes')({
 
 head: () => pageHead('Integrações', 'Status real das conexões e fontes externas de informação.'),
 component: Integrations,
});
