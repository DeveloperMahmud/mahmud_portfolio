type ProjectSummary = {
  id:string;
  slug:string;
  title:string;
  coverImage:string|null;
  category:string;
  service:string|null;
};

const normalized=(value:string|null)=>value?.trim().toLowerCase()||'';

// The caller supplies the same public, publication-date-filtered pool used for Next.
export function relatedProjects(current:Pick<ProjectSummary,'id'|'category'|'service'> & {relatedProjectIds?:string[]}, pool:ProjectSummary[], nextId?:string){
  const category=normalized(current.category);
  const service=normalized(current.service);
  const picks=new Map((current.relatedProjectIds??[]).map((id,i)=>[id,100-i]));
  return pool.filter(item=>item.id!==current.id&&item.id!==nextId)
    .map(item=>({
      item,
      score:picks.get(item.id) ?? (category&&category===normalized(item.category)?2:0)+(service&&service===normalized(item.service)?1:0)
    }))
    .filter(match=>match.score>0)
    .sort((a,b)=>b.score-a.score)
    .slice(0,3)
    .map(({item:{slug,title,category,coverImage}})=>({slug,title,category,coverImage}));
}
