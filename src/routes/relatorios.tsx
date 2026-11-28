import { createFileRoute } from '@tanstack/react-router';
import { Reports } from '@/components/commercial';
import { pageHead } from '@/components/shared';
export const Route = createFileRoute('/relatorios')({
 
 head: () => pageHead('Relatórios', 'Revise e exporte relatórios e propostas em PDF.'),
 component: Reports,
});
