import { createFileRoute } from '@tanstack/react-router';
import { AuditHistory } from '@/components/audit-history';
import { pageHead } from '@/components/shared';
export const Route = createFileRoute('/google-business')({
 
 head: () => pageHead('Google Business Profile', 'Critérios e evidências de avaliações de Google Business Profile.'),
 component: () => <AuditHistory category='gbp' />,
});
