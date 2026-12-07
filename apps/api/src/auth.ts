import { Injectable, CanActivate, ExecutionContext, SetMetadata, UnauthorizedException, ForbiddenException, createParamDecorator } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { PrismaService } from './prisma.service';
export const Roles = (...roles: string[]) => SetMetadata('roles', roles);
export const CurrentUser = createParamDecorator((_d,ctx)=>ctx.switchToHttp().getRequest().user);
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private jwt: JwtService, private db: PrismaService) {}
  async canActivate(ctx: ExecutionContext) {
    const req=ctx.switchToHttp().getRequest(); const token=(req.headers.authorization||'').replace(/^Bearer /,'');
    if(!token) throw new UnauthorizedException();
    try { const p=this.jwt.verify(token); const user=await this.db.user.findUnique({where:{id:p.sub},select:{id:true,email:true,name:true,role:true,isBanned:true}});
      if(!user || user.isBanned) throw new Error(); req.user=user; return true;
    } catch { throw new UnauthorizedException('Invalid or expired token'); }
  }
}
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(ctx:ExecutionContext) { const roles=this.reflector.get<string[]>('roles',ctx.getHandler())||[]; if(!roles.length)return true; const user=ctx.switchToHttp().getRequest().user; if(!user||!roles.includes(user.role))throw new ForbiddenException(); return true; }
}
