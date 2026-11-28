import { createFileRoute } from '@tanstack/react-router';
import { Proposals } from '@/components/commercial';
import { pageHead } from '@/components/shared';
export const Route = createFileRoute('/propostas')({
 
 head: () => pageHead('Propostas comerciais', 'Pacotes e propostas comerciais fundamentadas em diagnósticos.'),
 component: Proposals,
});
