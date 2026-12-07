import { createServer } from 'http';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
const prisma=new PrismaClient();
const pub=new Redis(process.env.REDIS_URL||'redis://localhost:6379');
const sub=pub.duplicate();
const io=new Server(createServer(),{cors:{origin:(process.env.CORS_ORIGIN||'http://localhost:3000').split(','),credentials:true}});
io.adapter(createAdapter(pub,sub));
io.use((socket,next)=>{try{const token=socket.handshake.auth?.token;if(!token)throw new Error('Missing token');const p=jwt.verify(token,process.env.JWT_SECRET||'local-only-change-me') as any;socket.data.userId=p.sub;socket.data.role=p.role;next();}catch{next(new Error('Unauthorized'));}});
const online=new Set<string>();
io.on('connection',socket=>{
 const userId=socket.data.userId as string;
 online.add(userId);socket.join(`notify:${userId}`);
 io.emit('presence:update',[...online]);
 socket.on('presence:join',()=>socket.emit('presence:update',[...online]));
 socket.on('room:join',async(roomId:string)=>{const member=await prisma.roomMember.findUnique({where:{roomId_userId:{roomId,userId}}});const room=await prisma.room.findUnique({where:{id:roomId},select:{kind:true}});if(member||room?.kind==='CHANNEL')socket.join(roomId);});
 socket.on('room:leave',(roomId:string)=>socket.leave(roomId));
 socket.on('typing',(data:{roomId:string,isTyping:boolean})=>socket.to(data.roomId).emit('typing',{roomId:data.roomId,userId,isTyping:Boolean(data.isTyping)}));
 socket.on('message:send',async(data:{roomId:string,text:string,type?:'TEXT'|'IMAGE'|'FILE',fileUrl?:string},ack?:(v:any)=>void)=>{
   try{if(!data?.roomId||(!data.text&&!data.fileUrl))throw new Error('Invalid message');const room=await prisma.room.findUnique({where:{id:data.roomId}});if(!room)throw new Error('Room not found');const member=await prisma.roomMember.findUnique({where:{roomId_userId:{roomId:data.roomId,userId}}});if(room.kind==='DM'&&!member)throw new Error('Not a room member');
   const msg=await prisma.message.create({data:{roomId:data.roomId,authorId:userId,text:data.text,type:data.type||'TEXT',fileUrl:data.fileUrl},include:{author:{select:{id:true,name:true}}}});
   io.to(data.roomId).emit('message:new',msg);
   if(room.kind==='DM'){const peers=await prisma.roomMember.findMany({where:{roomId:data.roomId,userId:{not:userId}}});for(const peer of peers)await prisma.notification.create({data:{userId:peer.userId,kind:'DM',payload:{roomId:data.roomId,messageId:msg.id}}});}
   ack?.({ok:true,message:msg});
   }catch(e:any){ack?.({ok:false,error:e.message});}
 });
 socket.on('disconnect',()=>{online.delete(userId);io.emit('presence:update',[...online]);});
});
const server=io.httpServer;server.listen(Number(process.env.WS_PORT)||4001,'0.0.0.0',()=>console.log('Socket server listening'));
process.on('SIGTERM',async()=>{await prisma.$disconnect();await pub.quit();await sub.quit();server.close();});
