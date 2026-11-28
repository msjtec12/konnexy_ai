import { createFileRoute } from '@tanstack/react-router';
import { ManualAudit } from '@/components/manual-audit';
import { pageHead } from '@/components/shared';
export const Route = createFileRoute('/nova-auditoria')({
 
 head: () => pageHead('Nova auditoria', 'Auditoria manual com critérios, evidências e Konnexy Digital Score.'),
 component: ManualAudit,
});
