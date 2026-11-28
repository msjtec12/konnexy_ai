import { createFileRoute } from '@tanstack/react-router';
import { Dashboard } from '@/components/dashboard';
import { pageHead } from '@/components/shared';
export const Route = createFileRoute('/')({
 
 head: () => pageHead('Visão geral', 'Auditorias digitais e oportunidades comerciais fundamentadas em evidências.'),
 component: Dashboard,
});
