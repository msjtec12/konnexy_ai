import { createFileRoute } from '@tanstack/react-router';
import { Companies } from '@/components/companies';
import { pageHead } from '@/components/shared';
export const Route = createFileRoute('/empresas')({
 validateSearch: (input: Record<string, unknown>): { q?: string } => typeof input['q'] === 'string' ? { q: input['q'] } : {},
 head: () => pageHead('Empresas', 'Cadastre e organize as empresas do seu espaço de trabalho.'),
 component: Companies,
});
