type Entry={title:string;slug:string;category?:string|null;service?:string|null;description?:string|null;excerpt?:string|null};
const terms=(s:string)=>s.toLowerCase().match(/[\p{L}\p{M}\d]+/gu)??[];
const common=new Set('the and for that with this have can show your about how what any please need project projects design work example examples'.split(' '));
const aliases:Record<string,string>={'আমাজন':'amazon','অ্যামাজন':'amazon','ওয়েবসাইট':'website','ওয়েবসাইট':'website','ব্রাশ':'brush','ফিল্টার':'filter','মোশন':'motion','লোগো':'logo','লিস্টিং':'listing','লটি':'lottie','ওয়ার্ডপ্রেস':'wordpress','পানি':'water'};
export function relevantPortfolio<T extends Entry>(query:string,items:T[],limit:number){
  const words=[...new Set(terms(query).map(word=>aliases[word]||word).filter(word=>word.length>2&&!common.has(word)))].slice(0,30);
  return items.map(item=>{
    const title=new Set(terms(item.title+' '+item.slug));
    const detail=new Set(terms([item.category,item.service,item.description,item.excerpt].join(' ')));
    const score=words.reduce((total,word)=>total+(title.has(word)?5:detail.has(word)?1:0),0);
    return {item,score};
  }).filter(result=>result.score>0).sort((a,b)=>b.score-a.score).slice(0,limit).map(result=>result.item);
}
