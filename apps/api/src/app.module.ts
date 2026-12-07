import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ApiController } from './api.controller';
import { ApiService } from './api.service';
import { PrismaService } from './prisma.service';
import { JwtAuthGuard, RolesGuard } from './auth';
import { JobsService } from './jobs.service';
@Module({imports:[JwtModule.register({secret:process.env.JWT_SECRET||'local-only-change-me',signOptions:{expiresIn:process.env.JWT_EXPIRES_IN||'7d'}})],controllers:[ApiController],providers:[ApiService,PrismaService,JwtAuthGuard,RolesGuard,JobsService]})
export class AppModule {}
