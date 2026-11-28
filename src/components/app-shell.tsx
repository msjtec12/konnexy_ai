import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { LayoutDashboard, Plus, Building2, History, MapPin, Globe, MapPinned, Sparkles, Users, BrainCircuit, ListChecks, FileText, Files, Settings2, Unplug, Search, Bell, ChevronDown, PanelLeftClose, PanelLeftOpen, Menu, LogOut, ArrowUpRight, Sun, Moon, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth-client';
import icon from '@/assets/konnexy-icon.asset.json';
import { useWorkspace } from './workspace-provider';
import { AuthDialog } from './auth-dialog';

export const navigation = [
 {path:'/',label:'Dashboard',icon:LayoutDashboard,group:'workspace'},
 {path:'/nova-auditoria',label:'Nova auditoria',icon:Plus,group:'workspace'},
 {path:'/empresas',label:'Empresas',icon:Building2,group:'workspace'},
 {path:'/historico',label:'Histórico de auditorias',icon:History,group:'workspace'},
 {path:'/google-business',label:'Google Business Profile',icon:MapPin,group:'analysis'},
 {path:'/auditoria-sites',label:'Auditoria de sites',icon:Globe,group:'analysis'},
 {path:'/seo-local',label:'SEO local',icon:MapPinned,group:'analysis'},
 {path:'/geo-aeo',label:'GEO e AEO',icon:Sparkles,group:'analysis'},
 {path:'/concorrentes',label:'Concorrentes',icon:Users,group:'analysis'},
 {path:'/inteligencia',label:'Inteligência artificial',icon:BrainCircuit,group:'analysis'},
 {path:'/plano-de-acao',label:'Plano de ação',icon:ListChecks,group:'commercial'},
 {path:'/propostas',label:'Propostas comerciais',icon:FileText,group:'commercial'},
 {path:'/relatorios',label:'Relatórios',icon:Files,group:'commercial'},
 {path:'/integracoes',label:'Integrações',icon:Unplug,group:'settings'},
 {path:'/configuracoes',label:'Configurações',icon:Settings2,group:'settings'},
] as const;
export function AppShell({children}:{children:ReactNode}){
 const {user,data,setAuthOpen}=useWorkspace();const [collapsed,setCollapsed]=useState(false);const [mobile,setMobile]=useState(false);const [dark,setDark]=useState(false);const [search,setSearch]=useState('');
 const location=useLocation();const navigate=useNavigate();const queryClient=useQueryClient();
 useEffect(()=>{const theme=localStorage.getItem('konnexy-theme');setDark(theme==='dark');document.documentElement.classList.toggle('dark',theme==='dark');},[]);
 const theme=()=>{const next=!dark;setDark(next);document.documentElement.classList.toggle('dark',next);localStorage.setItem('konnexy-theme',next?'dark':'light');};
 const signOut=async()=>{await queryClient.cancelQueries();queryClient.clear();await authClient.signOut();await navigate({to:'/',replace:true});toast.success('Você saiu da sua conta.');};
 const name=data?.profile?.display_name||'Meu espaço';
 return <><aside className={`app-sidebar ${collapsed?'collapsed':''} ${mobile?'mobile-open':''}`} aria-label="Navegação principal"><Link to="/" className="brand" onClick={()=>setMobile(false)}><img src={icon.url} alt=""/><div className="brand-copy"><div className="brand-name">konnexy<span className="text-sidebar-primary">.</span></div><div className="brand-tag">AUDIT AI · INTELIGÊNCIA DIGITAL</div></div></Link><div className="workspace-switch"><div className="workspace-symbol"><Building2 size={17}/></div><div className="flex-1"><strong className="block font-medium text-sidebar-accent-foreground">Konnexy Workspace</strong><span className="mt-1 block text-[10px]">{user?'Seu espaço de trabalho':'Auditoria & estratégia'}</span></div><ChevronDown size={14}/></div><nav className="sidebar-nav">{[['workspace','Workspace'],['analysis','Análise digital'],['commercial','Estratégia & negócios']].map(([group,label])=><div key={group}><div className="nav-label">{label}</div>{navigation.filter(item=>item.group===group).map(item=><Link key={item.path} to={item.path} className={`nav-item ${location.pathname===item.path?'active':''}`} onClick={()=>setMobile(false)} title={collapsed?item.label:undefined}><item.icon/><span>{item.label}</span>{item.path==='/inteligencia'&&<span className="nav-badge">AI</span>}</Link>)}</div>)}</nav><div className="sidebar-bottom">{navigation.filter(n=>n.group==='settings').map(item=><Link to={item.path} key={item.path} className={`nav-item ${location.pathname===item.path?'active':''}`} onClick={()=>setMobile(false)} title={collapsed?item.label:undefined}><item.icon/><span>{item.label}</span></Link>)}<div className="sidebar-foot"><div className="avatar">{user?name.slice(0,2).toUpperCase():'K'}</div><div className="flex-1 text-[11px]"><strong className="font-medium text-sidebar-accent-foreground">{user?name:'Konnexy Audit AI'}</strong><p className="mt-1 text-[9px]">{data?.membership.role==='admin'?'Administrador':'Diagnósticos com evidências'}</p></div><ShieldCheck size={16}/></div></div></aside>{mobile&&<div className="fixed inset-0 z-30 bg-foreground/30" onClick={()=>setMobile(false)} aria-hidden="true"/>}<div className={`app-main ${collapsed?'collapsed':''}`}><header className="app-header"><div className="flex items-center gap-3"><Button className="mobile-only" size="icon" variant="ghost" aria-label="Abrir menu" onClick={()=>setMobile(true)}><Menu/></Button><Button className="desktop-collapse text-muted-foreground" variant="ghost" size="icon" aria-label={collapsed?'Expandir menu':'Recolher menu'} onClick={()=>setCollapsed(!collapsed)}>{collapsed?<PanelLeftOpen/>:<PanelLeftClose/>}</Button><form className="header-search" onSubmit={e=>{e.preventDefault();void navigate({to:'/empresas',search:{q:search}});}}><Search size={16}/><input aria-label="Buscar empresas" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar empresas..."/></form></div><div className="header-actions"><Button variant="ghost" size="icon" onClick={theme} aria-label={dark?'Ativar modo claro':'Ativar modo escuro'} title={dark?'Modo claro':'Modo escuro'} className="text-muted-foreground">{dark?<Sun/>:<Moon/>}</Button><Button variant="ghost" size="icon" aria-label="Notificações" onClick={()=>toast('Nenhuma notificação no momento.')} className="text-muted-foreground"><Bell/></Button><div className="divider"/>{user?<><Link to="/configuracoes" className="flex items-center gap-2"><div className="avatar">{name.slice(0,2).toUpperCase()}</div><span className="header-user-name text-xs">{name}</span></Link><Button variant="ghost" size="icon" onClick={signOut} aria-label="Sair da conta" title="Sair da conta"><LogOut/></Button></>:<Button variant="outline" size="sm" onClick={()=>setAuthOpen(true)}>Entrar <ArrowUpRight/></Button>}</div></header><main className="content">{children}</main></div><AuthDialog/></>;
}