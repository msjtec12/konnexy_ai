import { createFileRoute } from '@tanstack/react-router';
import { AuditHistory } from '@/components/audit-history';
import { pageHead } from '@/components/shared';
export const Route = createFileRoute('/auditoria-sites')({
 
 head: () => pageHead('Auditoria de sites', 'Avaliações manuais de website e SEO técnico.'),
 component: () => <AuditHistory category='website' />,
});
