import { createFileRoute } from '@tanstack/react-router';
import { ActionPlans } from '@/components/commercial';
import { pageHead } from '@/components/shared';
export const Route = createFileRoute('/plano-de-acao')({
 
 head: () => pageHead('Plano de ação', 'Tarefas priorizadas a partir de evidências da auditoria.'),
 component: ActionPlans,
});
