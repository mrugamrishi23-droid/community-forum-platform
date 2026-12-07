import { Injectable, BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from './prisma.service';
import * as bcrypt from 'bcrypt';
import { MeiliSearch } from 'meilisearch';
import { randomBytes } from 'crypto';
@Injectable()
export class ApiService {
  private search = new MeiliSearch({host:process.env.MEILI_HOST||'http://localhost:7700',apiKey:process.env.MEILI_MASTER_KEY});
  constructor(private db:PrismaService, private jwt:JwtService) {}
  token(user:any){return {accessToken:this.jwt.sign({sub:user.id,role:user.role}),user};}
  async register(d:any){if(!d.email||!d.password||!d.name)throw new BadRequestException('name, email and password are required'); if(d.password.length<8)throw new BadRequestException('Password must contain at least 8 characters'); const user=await this.db.user.create({data:{email:d.email.toLowerCase(),name:d.name,password:await bcrypt.hash(d.password,12)}}); return this.token({id:user.id,email:user.email,name:user.name,role:user.role});}
  async login(d:any){const user=await this.db.user.findUnique({where:{email:String(d.email||'').toLowerCase()}}); if(!user||user.isBanned||!await bcrypt.compare(d.password||'',user.password))throw new UnauthorizedException('Invalid credentials'); return this.token({id:user.id,email:user.email,name:user.name,role:user.role});}
  async categories(){return this.db.category.findMany({include:{_count:{select:{posts:true}}},orderBy:{name:'asc'}});}
  async tags(){return this.db.tag.findMany({orderBy:{name:'asc'}});}
  async posts(q:any){const page=Math.max(1,Number(q.page)||1), take=Math.min(50,Math.max(1,Number(q.take)||20)); return this.db.post.findMany({where:{...(q.category?{category:{slug:q.category}}:{}),...(q.tag?{tags:{some:{slug:q.tag}}}:{})},include:{author:{select:{id:true,name:true,avatarUrl:true}},category:true,tags:true,_count:{select:{comments:true,votes:true}}},orderBy:q.sort==='top'?[{score:'desc'},{createdAt:'desc'}]:{createdAt:'desc'},skip:(page-1)*take,take});}
  async post(id:string){const p=await this.db.post.findUnique({where:{id},include:{author:{select:{id:true,name:true}},category:true,tags:true,comments:{where:{parentId:null},include:{author:{select:{id:true,name:true}},replies:{include:{author:{select:{id:true,name:true}},replies:true}}},orderBy:{createdAt:'asc'}}}}); if(!p)throw new NotFoundException('Post not found'); return p;}
  async createPost(user:any,d:any){const p=await this.db.post.create({data:{title:d.title,contentMd:d.contentMd,categoryId:d.categoryId,authorId:user.id,tags:{connect:(d.tagIds||[]).map((id:string)=>({id}))}},include:{author:true,category:true,tags:true}}); this.index(p).catch(()=>{}); await this.mentions(p.contentMd,user.id,'POST',p.id); return p;}
  async index(p:any){try{await this.search.index('posts').addDocuments([{id:p.id,title:p.title,contentMd:p.contentMd,categoryId:p.categoryId,createdAt:p.createdAt}]);}catch{}}
  async updatePost(id:string,user:any,d:any){const p=await this.db.post.findUnique({where:{id}});if(!p)throw new NotFoundException();if(p.authorId!==user.id&&!['ADMIN','MOD'].includes(user.role))throw new UnauthorizedException();return this.db.post.update({where:{id},data:{title:d.title??p.title,contentMd:d.contentMd??p.contentMd,categoryId:d.categoryId??p.categoryId}});}
  async deletePost(id:string,user:any){const p=await this.db.post.findUnique({where:{id}});if(!p)throw new NotFoundException();if(p.authorId!==user.id&&!['ADMIN','MOD'].includes(user.role))throw new UnauthorizedException();return this.db.post.delete({where:{id}});}
  async vote(id:string,user:any,d:any){
    if(!['UP','DOWN'].includes(d.type)) throw new BadRequestException('type must be UP or DOWN');
    return this.db.$transaction(async tx => {
      const old = await tx.vote.findUnique({where:{userId_postId:{userId:user.id,postId:id}}});
      if(old && old.type === d.type) {
        await tx.vote.delete({where:{id:old.id}});
      } else if(old) {
        await tx.vote.update({where:{id:old.id},data:{type:d.type}});
      } else {
        await tx.vote.create({data:{userId:user.id,postId:id,type:d.type}});
      }
      const votes = await tx.vote.findMany({where:{postId:id}});
      const score = votes.reduce((s,v)=>s+(v.type==='UP'?1:-1),0);
      return tx.post.update({where:{id},data:{score}});
    });
  }
  async bookmark(id:string,user:any){const old=await this.db.bookmark.findUnique({where:{userId_postId:{userId:user.id,postId:id}}});return old?this.db.bookmark.delete({where:{id:old.id}}):this.db.bookmark.create({data:{userId:user.id,postId:id}});}
  async comment(user:any,d:any){const c=await this.db.comment.create({data:{postId:d.postId,authorId:user.id,contentMd:d.contentMd,parentId:d.parentId||null},include:{author:{select:{id:true,name:true}}}});const post=await this.db.post.findUnique({where:{id:d.postId}});if(post&&post.authorId!==user.id)await this.db.notification.create({data:{userId:post.authorId,kind:'COMMENT',payload:{postId:d.postId,commentId:c.id}}});await this.mentions(c.contentMd,user.id,'COMMENT',c.id);return c;}
  async mentions(content:string,actor:string,kind:string,target:string){const names=[...content.matchAll(/@([a-zA-Z0-9_]+)/g)].map(m=>m[1]);if(!names.length)return;const users=await this.db.user.findMany({where:{name:{in:names}}});for(const u of users)if(u.id!==actor)await this.db.notification.create({data:{userId:u.id,kind:'MENTION',payload:{kind,target,actor}}});}
  async searchPosts(q:string){try{const r=await this.search.index('posts').search(q,{limit:30});return r.hits;}catch{return this.db.post.findMany({where:{OR:[{title:{contains:q,mode:'insensitive'}},{contentMd:{contains:q,mode:'insensitive'}}]},take:30,include:{author:true,category:true}});}}
  async flag(user:any,d:any){return this.db.flag.create({data:{reporterId:user.id,reason:d.reason,targetPostId:d.postId||null,targetCommentId:d.commentId||null}});}
  async queue(){return this.db.flag.findMany({where:{status:'PENDING'},include:{reporter:true,targetPost:true,targetComment:true},orderBy:{createdAt:'asc'}});}
  async resolve(id:string,d:any){return this.db.flag.update({where:{id},data:{status:d.status}});}
  async rooms(user:any){return this.db.room.findMany({where:{OR:[{kind:'CHANNEL'},{members:{some:{userId:user.id}}}]},include:{members:{include:{user:{select:{id:true,name:true}}}},_count:{select:{messages:true}}}});}
  async dm(user:any,otherId:string){const existing=await this.db.room.findFirst({where:{kind:'DM',members:{every:{userId:{in:[user.id,otherId]}}},AND:[{members:{some:{userId:user.id}}},{members:{some:{userId:otherId}}}]},include:{members:true}});if(existing)return existing;return this.db.room.create({data:{kind:'DM',members:{create:[{userId:user.id},{userId:otherId}]}}});}
  async messages(roomId:string,page=1){return this.db.message.findMany({where:{roomId},include:{author:{select:{id:true,name:true}}},orderBy:{createdAt:'desc'},take:50,skip:(page-1)*50});}
  async users(){return this.db.user.findMany({where:{isBanned:false},select:{id:true,name:true,email:true,role:true,avatarUrl:true},take:100});}
  async notifications(user:any){return this.db.notification.findMany({where:{userId:user.id},orderBy:{createdAt:'desc'},take:50});}
  async upload(file:any){if(!file)throw new BadRequestException('file is required');if(file.size>5*1024*1024)throw new BadRequestException('Maximum file size is 5MB');if(!['image/png','image/jpeg','image/gif','application/pdf','text/plain'].includes(file.mimetype))throw new BadRequestException('Unsupported file type');return {url:`/uploads/${file.filename}`,name:file.originalname};}
  async createWebhook(d:any){return this.db.webhook.create({data:{url:d.url,events:d.events||[],secret:randomBytes(24).toString('hex')}});}
}