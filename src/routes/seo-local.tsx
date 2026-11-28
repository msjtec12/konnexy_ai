import { createFileRoute } from '@tanstack/react-router';
import { AuditHistory } from '@/components/audit-history';
import { pageHead } from '@/components/shared';
export const Route = createFileRoute('/seo-local')({
 
 head: () => pageHead('SEO local', 'Consistência comercial e conteúdo para negócios locais.'),
 component: () => <AuditHistory category='local' />,
});
