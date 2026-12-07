const API=process.env.NEXT_PUBLIC_API_URL||'http://localhost:3101';
export function token(){if(typeof window==='undefined')return '';return localStorage.getItem('forum_token')||'';}
export async function api(path:string,options:RequestInit={}){const headers=new Headers(options.headers);if(!(options.body instanceof FormData))headers.set('Content-Type','application/json');if(token())headers.set('Authorization',`Bearer ${token()}`);const r=await fetch(`${API}${path}`,{...options,headers,cache:'no-store'});if(!r.ok){const data=await r.json().catch(()=>({}));throw new Error(data.message||`Request failed (${r.status})`);}return r.status===204?null:r.json();}

