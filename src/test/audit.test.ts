import {describe,it,expect} from 'vitest';
import {categories,criteria,digitalScore,scoreLabel,packages,canRecommendAds,checksSchema,type AuditCheck} from '@/lib/audit';
const all=(status:AuditCheck['status']):AuditCheck[]=>criteria.map(c=>({id:c.id,status,evidence:status==='unavailable'?'':'Observação verificada na visita'}));
describe('Konnexy Digital Score',()=>{
 it('uses the six exact category weights',()=>{expect(categories.map(c=>c.weight)).toEqual([25,20,20,15,10,10]);expect(categories.reduce((s,c)=>s+c.weight,0)).toBe(100);});
 it('does not assign zero to unavailable checks',()=>{expect(digitalScore(all('unavailable'))).toMatchObject({score:null,coverage:0});});
 it('normalizes only evaluated criteria and reports weighted coverage',()=>{const checks=all('unavailable');checks[0]={id:'gbp-info',status:'pass',evidence:'Perfil conferido'};expect(digitalScore(checks)).toMatchObject({score:100,coverage:13});});
 it('confirmed absence contributes zero when documented',()=>{const checks=all('pass').map(c=>c.id==='gbp-info'||c.id==='gbp-category'?{...c,status:'fail' as const}:c);expect(digitalScore(checks)).toMatchObject({score:75,coverage:100});});
 it('partial criteria receive fifty points',()=>{expect(digitalScore(all('partial')).score).toBe(50);});
 it.each([[0,'Crítica'],[39,'Crítica'],[40,'Insuficiente'],[59,'Insuficiente'],[60,'Intermediária'],[74,'Intermediária'],[75,'Avançada'],[89,'Avançada'],[90,'Excelente'],[100,'Excelente']] as const)('classifies score %i as %s',(score,label)=>{expect(scoreLabel(score)).toBe(label);});
 it('requires evidence for an evaluated check',()=>{expect(checksSchema.safeParse(all('fail').map(c=>({...c,evidence:''}))).success).toBe(false);});
 it('rejects duplicate criteria',()=>{const checks=all('pass');checks[1]={id:'gbp-info',status:'pass',evidence:'Duplicado'};expect(checksSchema.safeParse(checks).success).toBe(false);});
});
describe('Commercial rules',()=>{
 it.each([['visibility',250,0],['presence',697,0],['engine',197,350],['full',597,350]] as const)('sets package %s to the requested prices',(id,setup,monthly)=>{expect(packages.find(p=>p.id===id)).toMatchObject({setup,monthly});});
 it('blocks paid traffic until contact and service readiness are confirmed',()=>{expect(canRecommendAds(all('unavailable'))).toBe(false);expect(canRecommendAds(all('partial'))).toBe(false);expect(canRecommendAds(all('pass'))).toBe(true);expect(canRecommendAds(all('pass').map(c=>c.id==='conversion-ready'?{...c,status:'fail' as const}:c))).toBe(false);});
});