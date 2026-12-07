import { Controller, Get, Post, Put, Delete, Body, Param, Query, Req, UseGuards, UseInterceptors, UploadedFile, UsePipes, ValidationPipe } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { ApiService } from './api.service';
import { JobsService } from './jobs.service';
import { JwtAuthGuard, RolesGuard, Roles, CurrentUser } from './auth';
import { IsEmail, IsOptional, IsString, MinLength, IsIn, IsArray, IsUrl } from 'class-validator';
class Credentials { @IsEmail() email:string; @IsString() @MinLength(8) password:string; }
class RegisterDto extends Credentials { @IsString() name:string; }
class PostDto { @IsString() @MinLength(5) title:string; @IsString() @MinLength(1) contentMd:string; @IsString() categoryId:string; @IsOptional() @IsArray() tagIds?:string[]; }
class VoteDto { @IsIn(['UP','DOWN']) type:'UP'|'DOWN'; }
@Controller()
@UsePipes(new ValidationPipe({whitelist:true,transform:true}))
export class ApiController {
 constructor(private s:ApiService, private jobs:JobsService){}
 @Post('auth/register') register(@Body()d:RegisterDto){return this.s.register(d)}
 @Post('auth/login') login(@Body()d:Credentials){return this.s.login(d)}
 @Get('auth/me') @UseGuards(JwtAuthGuard) me(@CurrentUser()u:any){return u}
 @Get('users') @UseGuards(JwtAuthGuard) users(){return this.s.users()}
 @Get('categories') categories(){return this.s.categories()}
 @Post('categories') @UseGuards(JwtAuthGuard,RolesGuard) @Roles('ADMIN') category(@Body()d:any){return this.s['db'].category.create({data:{name:d.name,slug:d.slug,desc:d.desc}})}
 @Get('tags') tags(){return this.s.tags()}
 @Post('tags') @UseGuards(JwtAuthGuard,RolesGuard) @Roles('ADMIN') tag(@Body()d:any){return this.s['db'].tag.create({data:{name:d.name,slug:d.slug}})}
 @Get('posts') posts(@Query()q:any){return this.s.posts(q)}
 @Get('posts/:id') post(@Param('id')id:string){return this.s.post(id)}
 @Post('posts') @UseGuards(JwtAuthGuard) createPost(@CurrentUser()u:any,@Body()d:PostDto){return this.s.createPost(u,d)}
 @Put('posts/:id') @UseGuards(JwtAuthGuard) update(@Param('id')id:string,@CurrentUser()u:any,@Body()d:any){return this.s.updatePost(id,u,d)}
 @Delete('posts/:id') @UseGuards(JwtAuthGuard) delete(@Param('id')id:string,@CurrentUser()u:any){return this.s.deletePost(id,u)}
 @Post('posts/:id/vote') @UseGuards(JwtAuthGuard) vote(@Param('id')id:string,@CurrentUser()u:any,@Body()d:VoteDto){return this.s.vote(id,u,d)}
 @Post('posts/:id/bookmark') @UseGuards(JwtAuthGuard) bookmark(@Param('id')id:string,@CurrentUser()u:any){return this.s.bookmark(id,u)}
 @Post('comments') @UseGuards(JwtAuthGuard) comment(@CurrentUser()u:any,@Body()d:any){return this.s.comment(u,d)}
 @Delete('comments/:id') @UseGuards(JwtAuthGuard) removeComment(@Param('id')id:string,@CurrentUser()u:any){return this.s['db'].comment.deleteMany({where:{id,OR:[{authorId:u.id},{post:{authorId:u.id}}]}})}
 @Get('rooms') @UseGuards(JwtAuthGuard) rooms(@CurrentUser()u:any){return this.s.rooms(u)}
 @Post('rooms/dm/:userId') @UseGuards(JwtAuthGuard) dm(@CurrentUser()u:any,@Param('userId')id:string){return this.s.dm(u,id)}
 @Get('rooms/:id/messages') @UseGuards(JwtAuthGuard) messages(@Param('id')id:string,@Query('page')p:string){return this.s.messages(id,Number(p)||1)}
 @Get('search/posts') search(@Query('q')q=''){return this.s.searchPosts(q)}
 @Post('moderation/flag') @UseGuards(JwtAuthGuard) flag(@CurrentUser()u:any,@Body()d:any){return this.s.flag(u,d)}
 @Get('moderation/queue') @UseGuards(JwtAuthGuard,RolesGuard) @Roles('ADMIN','MOD') queue(){return this.s.queue()}
 @Post('moderation/resolve/:id') @UseGuards(JwtAuthGuard,RolesGuard) @Roles('ADMIN','MOD') resolve(@Param('id')id:string,@Body()d:any){return this.s.resolve(id,d)}
 @Get('notify') @UseGuards(JwtAuthGuard) notify(@CurrentUser()u:any){return this.s.notifications(u)}
 @Post('notify/:id/read') @UseGuards(JwtAuthGuard) read(@Param('id')id:string,@CurrentUser()u:any){return this.s['db'].notification.updateMany({where:{id,userId:u.id},data:{seen:true}})}
 @Post('jobs/moderation/:flagId') @UseGuards(JwtAuthGuard,RolesGuard) @Roles('ADMIN','MOD') triage(@Param('flagId')id:string){return this.jobs.enqueueModeration(id)}
 @Post('notify/webhooks') @UseGuards(JwtAuthGuard,RolesGuard) @Roles('ADMIN') webhook(@Body()d:any){return this.s.createWebhook(d)}
 @Post('files/upload') @UseGuards(JwtAuthGuard) @UseInterceptors(FileInterceptor('file',{storage:diskStorage({destination:'uploads',filename:(_r,f,cb)=>cb(null,`${Date.now()}${extname(f.originalname)}`)}),limits:{fileSize:5*1024*1024}})) upload(@UploadedFile()f:any){return this.s.upload(f)}
 @Post('users/:id/ban') @UseGuards(JwtAuthGuard,RolesGuard) @Roles('ADMIN') ban(@Param('id')id:string,@Body()d:any){return this.s['db'].user.update({where:{id},data:{isBanned:Boolean(d.isBanned)}})}
 @Put('users/:id/role') @UseGuards(JwtAuthGuard,RolesGuard) @Roles('ADMIN') role(@Param('id')id:string,@Body()d:any){return this.s['db'].user.update({where:{id},data:{role:d.role}})}
}
