import { PrismaClient, Role, RoomType } from '@prisma/client';
import * as bcrypt from 'bcrypt';
const db = new PrismaClient();
async function main() {
  const accounts = [
    ['admin@forum.local','ForumAdmin123!','Forum Admin',Role.ADMIN],
    ['mod@forum.local','ForumMod123!','Forum Moderator',Role.MOD],
    ['alex@forum.local','ForumMember123!','Alex Member',Role.MEMBER],
    ['sam@forum.local','ForumMember123!','Sam Member',Role.MEMBER],
  ] as const;
  const users = [];
  for (const [email,password,name,role] of accounts) {
    users.push(await db.user.upsert({where:{email},update:{},create:{email,password:await bcrypt.hash(password,12),name,role}}));
  }
  const categoryData = [['General','general'],['Technology','technology'],['Announcements','announcements']] as const;
  const categories = [];
  for (const [name,slug] of categoryData) categories.push(await db.category.upsert({where:{slug},update:{},create:{name,slug,desc:`${name} discussions`}}));
  const tagData = [['Welcome','welcome'],['Question','question'],['Web Dev','web-dev'],['AI','ai'],['Community','community']] as const;
  const tags = [];
  for (const [name,slug] of tagData) tags.push(await db.tag.upsert({where:{slug},update:{},create:{name,slug}}));
  const samples = [
    ['Welcome to the community','Introduce yourself and share what you are working on.','general',0],
    ['What are you building this week?','Share a project, a question, or a small win.','technology',1],
  ] as const;
  for (const [title,content,slug,idx] of samples) {
    const existing = await db.post.findFirst({where:{title}});
    if (!existing) await db.post.create({data:{title,contentMd:content,authorId:users[idx+2].id,categoryId:categories.find(c=>c.slug===slug)!.id,tags:{connect:[{id:tags[idx].id}]},comments:{create:{contentMd:'Glad to be here!',authorId:users[3].id}}}});
  }
  for (const name of ['general','help']) await db.room.upsert({where:{slug:name},update:{},create:{kind:RoomType.CHANNEL,name:`#${name}`,slug:name,members:{create:users.map(u=>({userId:u.id}))}}});
}
main().finally(()=>db.$disconnect());
