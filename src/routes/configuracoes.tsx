import { createFileRoute } from '@tanstack/react-router';
import { Settings } from '@/components/settings';
import { pageHead } from '@/components/shared';
export const Route = createFileRoute('/configuracoes')({
 
 head: () => pageHead('Configurações', 'Gerencie seu perfil, segurança e exportação de dados.'),
 component: Settings,
});
