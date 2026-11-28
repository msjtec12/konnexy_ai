import { createFileRoute } from '@tanstack/react-router';
import { AuditHistory } from '@/components/audit-history';
import { pageHead } from '@/components/shared';
export const Route = createFileRoute('/geo-aeo')({
 
 head: () => pageHead('GEO e AEO', 'Preparação técnica e editorial para mecanismos de resposta.'),
 component: () => <AuditHistory category='geo' />,
});
