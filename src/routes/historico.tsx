import { createFileRoute } from '@tanstack/react-router';
import { AuditHistory } from '@/components/audit-history';
import { pageHead } from '@/components/shared';
export const Route = createFileRoute('/historico')({
 
 head: () => pageHead('Histórico de auditorias', 'Histórico verificável de auditorias e evolução da presença digital.'),
 component: AuditHistory,
});
