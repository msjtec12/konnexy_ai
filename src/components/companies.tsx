import { useState } from 'react';
import { Link, useSearch } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Building2,Plus,Search,Pencil,Archive,RotateCcw,ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CompanyDialog } from './company-dialog';
import { useWorkspace } from './workspace-provider';
import { AccessPrompt,EmptyState,PageHeading,WorkspaceStatus } from './shared';
import { archiveCompany,type Company } from '@/lib/data.functions';
import { useWebMCP } from 'use-webmcp-tool';
import { runWebMCPTool } from '@/lib/webmcp-telemetry';

export function Companies(){const {user,data,refresh,canEdit,loading,error,setAuthOpen}=useWorkspace();const search=useSearch({from:'/empresas'});const [q,setQ]=useState(search.q??'');const [archived,setArchived]=useState(false);const [open,setOpen]=useState(false);const [editing,setEditing]=useState<Company|undefined>();const archive=useServerFn(archiveCompany);
 const companies=data?.companies.filter(c=>c.archived===archived && [c.name,c.segment,c.city].join(' ').toLowerCase().includes(q.toLowerCase()))??[];
 useWebMCP({
  name:'read_visible_companies',
  description:'Consulta as empresas atualmente visíveis respeitando pesquisa e filtro de arquivamento.',
  inputSchema:{type:'object',properties:{},additionalProperties:false},
  annotations:{readOnlyHint:true,untrustedContentHint:true},
  execute:()=>runWebMCPTool('read_visible_companies',()=>{
   if(!user)throw new Error('Entre na sua conta para consultar empresas.');
   if(loading)return 'As empresas estão carregando.';
   if(error)throw new Error('As empresas não puderam ser carregadas.');
   return companies.length?companies.slice(0,100).map(c=>`${c.id}: ${c.name} · ${c.segment} · ${c.city}/${c.state}`).join('\n'):'Nenhuma empresa visível.';
  }),
 });
 const changeArchive=async(company:Company)=>{try{await archive({data:{id:company.id,archived:!company.archived}});await refresh();toast.success(company.archived?'Empresa restaurada.':'Empresa arquivada.');}catch(e){toast.error(e instanceof Error?e.message:'Não foi possível atualizar.');}};
 return <><PageHeading title="Empresas" description="Cada empresa, um novo potencial para descobrir."><Button disabled={!!user&&!canEdit} onClick={()=>{if(!user){setAuthOpen(true);return;}setEditing(undefined);setOpen(true);}}><Plus/>Cadastrar empresa</Button></PageHeading>{!user?<AccessPrompt/>:loading||error?<WorkspaceStatus/>:<><div className="filter-bar"><div className="field relative min-w-0 flex-1"><input aria-label="Pesquisar empresas" placeholder="Pesquisar por nome, segmento ou cidade" value={q} onChange={e=>setQ(e.target.value)}/></div><select className="select-control" value={archived?'archived':'active'} onChange={e=>setArchived(e.target.value==='archived')} aria-label="Status das empresas"><option value="active">Empresas ativas</option><option value="archived">Arquivadas</option></select><span className="text-xs text-muted-foreground">{companies.length} empresas</span></div><section className="panel">{!companies.length?<EmptyState icon={Building2} title={q?'Nenhuma empresa encontrada':'Seu próximo cliente começa aqui'} description={q?'Tente outro nome, segmento ou localização.':'Cadastre as informações da primeira empresa para iniciar uma auditoria.'}>{!q&&canEdit&&<Button onClick={()=>{if(!user){setAuthOpen(true);return;}setEditing(undefined);setOpen(true);}}><Plus/>Cadastrar empresa</Button>}</EmptyState>:<div className="table-scroll"><table className="data-table"><thead><tr><th>EMPRESA</th><th>LOCALIZAÇÃO</th><th>WEBSITE</th><th>AUDITORIAS</th><th>AÇÕES</th></tr></thead><tbody>{companies.map(c=><tr key={c.id}><td><div className="company-name"><div className="avatar">{c.name.slice(0,2).toUpperCase()}</div><div>{c.name}<small>{c.segment||'Segmento não informado'}</small></div></div></td><td>{[c.city,c.state].filter(Boolean).join(' / ')||'—'}</td><td>{c.website?<a href={c.website} target="_blank" rel="noreferrer" className="text-primary">Abrir website <ArrowUpRight className="inline size-3"/></a>:'Não informado'}</td><td>{data?.audits.filter(a=>a.company_id===c.id).length}</td><td><div className="flex gap-1">{canEdit&&<><Button variant="ghost" size="icon" aria-label={'Editar '+c.name} title="Editar empresa" onClick={()=>{setEditing(c);setOpen(true);}}><Pencil/></Button><Button variant="ghost" size="icon" aria-label={(archived?'Restaurar ':'Arquivar ')+c.name} title={archived?'Restaurar':'Arquivar'} onClick={()=>changeArchive(c)}>{archived?<RotateCcw/>:<Archive/>}</Button></>}<Button asChild variant="outline" size="sm"><Link to="/nova-auditoria">Auditar <ArrowUpRight/></Link></Button></div></td></tr>)}</tbody></table></div>}</section></>}<CompanyDialog open={open&&!!user} onOpenChange={setOpen} {...(editing?{company:editing}:{})}/></>;
}