import { z } from 'zod';

export const categories = [
  { id: 'gbp', label: 'Google Business Profile', short: 'Google Business', weight: 25 },
  { id: 'website', label: 'Website e SEO técnico', short: 'Website e SEO', weight: 20 },
  { id: 'local', label: 'SEO local', short: 'SEO local', weight: 20 },
  { id: 'reputation', label: 'Reputação digital', short: 'Reputação', weight: 15 },
  { id: 'conversion', label: 'Conversão digital', short: 'Conversão', weight: 10 },
  { id: 'geo', label: 'GEO e AEO', short: 'GEO e AEO', weight: 10 },
] as const;
export const criteria = [
  { id: 'gbp-info', category: 'gbp', title: 'Informações comerciais completas e corretas', action: 'Completar e corrigir as informações do perfil Google' },
  { id: 'gbp-category', category: 'gbp', title: 'Categorias e serviços relevantes', action: 'Revisar categorias e serviços do Google Business Profile' },
  { id: 'website-https', category: 'website', title: 'Website acessível e com HTTPS', action: 'Disponibilizar website seguro com HTTPS' },
  { id: 'website-meta', category: 'website', title: 'Title, descrição e estrutura de títulos adequados', action: 'Corrigir títulos e metadados do website' },
  { id: 'local-nap', category: 'local', title: 'Nome, endereço e telefone consistentes', action: 'Padronizar nome, endereço e telefone nos canais digitais' },
  { id: 'local-content', category: 'local', title: 'Conteúdo de serviços e região de atendimento', action: 'Criar conteúdo de serviços e da região de atendimento' },
  { id: 'reputation-reviews', category: 'reputation', title: 'Avaliações recentes de clientes verificáveis', action: 'Estruturar uma rotina de solicitação de avaliações reais' },
  { id: 'reputation-replies', category: 'reputation', title: 'Respostas profissionais às avaliações', action: 'Responder às avaliações dos clientes' },
  { id: 'conversion-contact', category: 'conversion', title: 'Contato e chamada para ação acessíveis', action: 'Melhorar contatos e chamadas para ação' },
  { id: 'conversion-ready', category: 'conversion', title: 'Atendimento e conversão preparados para receber leads', action: 'Preparar atendimento e conversão antes de investir em anúncios' },
  { id: 'geo-faq', category: 'geo', title: 'Perguntas frequentes e respostas objetivas', action: 'Adicionar perguntas frequentes e respostas claras' },
  { id: 'geo-schema', category: 'geo', title: 'Dados estruturados e identificação da empresa', action: 'Implementar dados estruturados e identificação da empresa' },
] as const;
export const checkSchema = z.object({ id: z.enum(criteria.map(c => c.id) as [string, ...string[]]), status: z.enum(['pass','partial','fail','unavailable']), evidence: z.string().max(3000) });
export type AuditCheck = z.infer<typeof checkSchema>;
export const checksSchema = z.array(checkSchema).length(criteria.length).superRefine((checks,ctx) => {
  if (new Set(checks.map(c=>c.id)).size !== criteria.length) ctx.addIssue({code:'custom',message:'Os critérios devem ser únicos.'});
  checks.forEach((check,index)=> { if(check.status !== 'unavailable' && !check.evidence.trim()) ctx.addIssue({code:'custom',message:'Informe a evidência de cada item avaliado.',path:[index,'evidence']}); });
});
export function digitalScore(checks: AuditCheck[]) {
  let points = 0; let evaluatedWeight = 0;
  const breakdown = categories.map(category => {
    const items = criteria.filter(c=>c.category===category.id);
    const evaluated = items.map(item=>checks.find(c=>c.id===item.id)).filter((c): c is AuditCheck=>!!c && c.status!=='unavailable');
    const coverage = evaluated.length/items.length;
    const sum = evaluated.reduce((n,c)=>n+(c.status==='pass'?100:c.status==='partial'?50:0),0);
    const score = evaluated.length ? sum/evaluated.length : null;
    const weight = category.weight*coverage;
    evaluatedWeight += weight; points += (score ?? 0)*weight;
    return {...category, score, coverage:coverage*100};
  });
  return { score:evaluatedWeight ? Math.round(points/evaluatedWeight):null, coverage:Math.round(evaluatedWeight), breakdown };
}
export function scoreLabel(score: number | null) {
  if(score===null) return 'Não avaliada';
  if(score<40) return 'Crítica'; if(score<60) return 'Insuficiente'; if(score<75) return 'Intermediária'; if(score<90) return 'Avançada'; return 'Excelente';
}
export const packages = [
  { id:'visibility', name:'Kit Visibilidade', setup:250, monthly:0, ads:false, services:['Otimização do Google Business Profile','Uma placa NFC inteligente'] },
  { id:'presence', name:'Presença Completa', setup:697, monthly:0, ads:false, services:['Website profissional','Otimização do Google Business Profile','Uma placa NFC inteligente'] },
  { id:'engine', name:'Motor de Clientes', setup:197, monthly:350, ads:true, services:['Otimização do Google Business Profile','Uma placa NFC inteligente','Gestão mensal de tráfego pago'] },
  { id:'full', name:'Pacote Full', setup:597, monthly:350, ads:true, services:['Website profissional','Otimização do Google Business Profile','Uma placa NFC inteligente','Gestão mensal de tráfego pago'] },
];
export const canRecommendAds = (checks: AuditCheck[]) => ['conversion-contact','conversion-ready'].every(id=>checks.find(c=>c.id===id)?.status==='pass');
export const money = (value:number) => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(value);